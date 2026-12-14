import {update} from './store.js';
const day = 86400000;
export const ratings = [
  {id: 'again', name: 'Не помню', delay: 600000},
  {id: 'hard', name: 'Сложно', delay: day},
  {id: 'easy', name: 'Легко', delay: 4 * day}
];
export function queue(state, deckId, at = Date.now()) {
  return state.decks.filter(deck => !deckId || deck.id === deckId)
    .flatMap(deck => deck.cards.filter(card => card.due <= at).map(card => ({
      ...card, deckId: deck.id, deckName: deck.name
    }))).sort((a, b) => a.due - b.due);
}
export function rate(deckId, cardId, ratingId, sessionId, at = Date.now()) {
  const rating = ratings.find(item => item.id === ratingId);
  if (!rating) throw new Error('Неизвестная оценка.');
  return update(state => {
    const card = state.decks.find(deck => deck.id === deckId)?.cards.find(item => item.id === cardId);
    if (!card) throw new Error('Карточка удалена.');
    if (card.due > at) throw new Error('Эта карточка уже оценена. Начните новое повторение.');
    card.due = at + rating.delay;
    state.events.push({deckId, cardId, rating: ratingId, sessionId, at});
  });
}
