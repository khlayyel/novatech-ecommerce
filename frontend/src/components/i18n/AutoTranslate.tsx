import { useEffect } from 'react';
import { getResource, useI18n } from '../../i18n';

const ATTRIBUTES = ['placeholder', 'aria-label', 'title', 'alt'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE']);
const SKIP_INPUT_TYPES = new Set(['text', 'search', 'email', 'password', 'number', 'date', 'tel', 'url']);

type Dictionary = Record<string, string>;

const dictionaryFor = (locale: string): Dictionary => {
  const resources = getResource(locale as 'fr' | 'en' | 'ar') as { auto?: Dictionary } | undefined;
  return resources?.auto ?? {};
};

/**
 * Traducteur d'interface pour les libellés historiques encore écrits en
 * français dans les composants : à chaque changement de langue, il remplace
 * les textes/attributs connus via la table `auto` des fichiers de ressources.
 * Les textes dynamiques restent gérés par `t()` dans les composants.
 */
const AutoTranslate = () => {
  const { locale } = useI18n();

  useEffect(() => {
    if (typeof document === 'undefined' || locale === 'fr') return;

    const dictionary = dictionaryFor(locale);
    if (Object.keys(dictionary).length === 0) return;

    const translateText = (value: string): string | null => {
      const trimmed = value.trim();
      if (!trimmed) return null;
      const translated = dictionary[trimmed];
      if (typeof translated !== 'string' || translated === trimmed) return null;
      return value.replace(trimmed, translated);
    };

    const translateElement = (element: Element) => {
      if (SKIP_TAGS.has(element.tagName)) return;
      if (element.closest('[data-no-translate]')) return;

      for (const attribute of ATTRIBUTES) {
        const current = element.getAttribute(attribute);
        if (!current) continue;
        const next = translateText(current);
        if (next) element.setAttribute(attribute, next);
      }

      if (element instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(element.type)) {
        const next = translateText(element.value);
        if (next) element.value = next;
      }
    };

    const translateNode = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const parent = node.parentElement;
        if (!parent || SKIP_TAGS.has(parent.tagName) || parent.closest('[data-no-translate]')) return;
        const next = translateText(node.nodeValue ?? '');
        if (next && next !== node.nodeValue) node.nodeValue = next;
        return;
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const element = node as Element;
      translateElement(element);

      if (
        element instanceof HTMLInputElement &&
        SKIP_INPUT_TYPES.has(element.type)
      ) {
        return;
      }

      element.childNodes.forEach(translateNode);
    };

    translateNode(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') {
          translateNode(mutation.target);
        } else if (mutation.type === 'attributes') {
          if (mutation.target instanceof Element) translateElement(mutation.target);
        } else {
          mutation.addedNodes.forEach(translateNode);
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRIBUTES
    });

    return () => observer.disconnect();
  }, [locale]);

  return null;
};

export default AutoTranslate;
