import {id, update} from './store.js';

export function saveDeck(deckId, name, description) {
  return update(state => {
    const deck = state.decks.find(item => item.id === deckId);
    if (deck) Object.assign(deck, {name, description});
    else state.decks.push({id: id(), name, description, cards: []});
  });
}
export function removeDeck(deckId) {
  return update(state => {
    state.decks = state.decks.filter(deck => deck.id !== deckId);
    state.events = state.events.filter(event => event.deckId !== deckId);
  });
}
export function saveCards(deckId, cards, cardId) {
  return update(state => {
    const deck = state.decks.find(item => item.id === deckId);
    if (!deck) throw new Error('Колода удалена.');
    if (cardId) {
      const card = deck.cards.find(item => item.id === cardId);
      if (!card) throw new Error('Карточка удалена.');
      Object.assign(card, cards[0]);
    } else {
      deck.cards.push(...cards.map(card => ({...card, id: id(), due: 0})));
    }
  });
}
export function removeCard(deckId, cardId) {
  return update(state => {
    const deck = state.decks.find(item => item.id === deckId);
    if (deck) deck.cards = deck.cards.filter(card => card.id !== cardId);
    state.events = state.events.filter(event => event.cardId !== cardId);
  });
}
export function generate(text) {
  const drafts = new Map();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '');
    const definition = line.match(/^(.+?)\s+[—–-]\s+(.+)$/) ?? line.match(/^([^:]{1,120}):\s+(.+)$/);
    const questionPair = line.match(/^(.+?\?)\s*(.+)$/);
    if (!questionPair && !definition) continue;
    const [, prompt, answer] = questionPair ?? definition;
    const term = prompt.trim();
    const question = term.endsWith('?') ? term : 'Что означает «' + term + '»?';
    if (question.length <= 350 && answer.trim().length <= 1200) {
      drafts.set(question.toLowerCase(), {question, answer: answer.trim(), tags: []});
    }
    if (drafts.size === 40) break;
  }
  return [...drafts.values()];
}
