import {read, id} from './store.js';
import {saveDeck, removeDeck, saveCards, removeCard, generate} from './decks.js';
import {queue, rate, ratings} from './review.js';
import {stats} from './stats.js';

const view = document.querySelector('#view');
const dialog = document.querySelector('#dialog');
const dialogBody = document.querySelector('#dialog-body');
const status = document.querySelector('#status');
const dateTime = new Intl.DateTimeFormat('ru-RU', {dateStyle:'short', timeStyle:'short'});
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[char]);
const metric = (value, label) => '<div class="metric"><strong>' + value + '</strong><span>' + label + '</span></div>';
const actions = content => '<div class="actions">' + content + '</div>';
const btn = (label, action, css = '', value = '') =>
  '<button type="button" class="' + css + '" data-action="' + action + '" data-value="' + esc(value) + '">' + label + '</button>';
const link = (label, route, css = '') => '<a class="button ' + css + '" href="#' + route + '">' + label + '</a>';
const empty = text => '<div class="panel empty">' + text + '</div>';
let session = null;
let toastTimer;
let filter = '';
const parts = () => (location.hash.slice(1) || 'decks').split('/');
const match = text => text.toLowerCase().includes(filter.toLowerCase().trim());
const dueText = card => card.due <= Date.now() ? 'К повторению' : dateTime.format(new Date(card.due));

function notify(message) {
  clearTimeout(toastTimer);
  status.textContent = message;
  status.hidden = false;
  toastTimer = setTimeout(() => { status.hidden = true; }, 4200);
}
function showDialog(title, html) {
  document.querySelector('#dialog-title').textContent = title;
  dialogBody.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialogBody.querySelector('input,textarea,button')?.focus();
}
function render() {
  try {
    const state = read();
    const [page, deckId] = parts();
    const deck = state.decks.find(item => item.id === deckId);
    for (const item of document.querySelectorAll('nav a')) {
      if (item.hash === '#' + page) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    if (page === 'decks') view.innerHTML = deckId ? (deck ? deckPage(state, deck) :
      empty('Колода не найдена. ' + link('К колодам','decks','ghost'))) : home(state);
    else if (page === 'review') view.innerHTML = reviewPage(state, deckId, deck);
    else if (page === 'stats') view.innerHTML = statsPage(state);
    else view.innerHTML = empty('Раздел не найден. ' + link('К колодам','decks','ghost'));
  } catch {
    view.innerHTML = empty('Не удалось прочитать данные. Проверьте доступ браузера к локальному хранилищу.');
  }
}
function home(state) {
  const total = state.decks.reduce((sum, deck) => sum + deck.cards.length, 0);
  return `<section class="hero"><div class="hero-copy"><h1>Учить и запоминать</h1>
    <p>Собирайте карточки по темам и повторяйте их, когда подойдёт срок.</p>
    ${link('Начать повторение','review')}</div></section>
    <section class="metrics" aria-label="Обзор">${metric(state.decks.length,'Колоды')}${metric(total,'Карточки')}${metric(queue(state).length,'К повторению')}</section>
    <section aria-labelledby="deck-title"><div class="row"><h2 id="deck-title">Мои колоды</h2>
    ${actions(search('Поиск по колодам') + btn('+ Новая колода','deck'))}</div>
    <div id="results">${deckResults(state)}</div></section>`;
}
function search(label) {
  return '<input type="search" class="search" aria-label="' + label + '" placeholder="' + label + '" value="' + esc(filter) + '">';
}
function deckResults(state) {
  const filtered = state.decks.filter(deck => match(deck.name + ' ' + deck.description));
  if (!filtered.length) return '<div class="heading">' + empty(filter.trim() ? 'Колоды не найдены.' : 'Создайте первую колоду.') + '</div>';
  return '<div class="grid">' + filtered.map(deck => `<article class="deck">
      <h3>${esc(deck.name)}</h3><p class="muted">${esc(deck.description)}</p>
      <small>Карточки: ${deck.cards.length} · К повторению: ${queue(state, deck.id).length}</small>
      ${link('Открыть →','decks/' + deck.id,'ghost')}</article>`).join('') + '</div>';
}
function deckPage(state, deck) {
  return `<div class="heading"><a class="muted" href="#decks">← Все колоды</a>
    <div class="row"><h1>${esc(deck.name)}</h1>${actions(btn('Изменить','deck','ghost',deck.id) + btn('Удалить','delete-deck','danger',deck.id))}</div>
    <p class="muted">${esc(deck.description)}</p></div>
    <div class="row heading">${search('Поиск по карточкам')}
    ${actions(btn('Из текста','generate','ghost') + btn('+ Карточка','card') + link('Повторить (' + queue(state, deck.id).length + ')','review/' + deck.id,''))}</div>
    <div id="results" class="stack">${cardResults(deck)}</div>`;
}
function cardResults(deck) {
  const cards = deck.cards.filter(card => match([card.question, card.answer, ...card.tags].join(' ')));
  if (!cards.length) return empty(filter.trim() ? 'Карточки не найдены.' : 'Добавьте карточки вручную или создайте их из текста.');
  return cards.map(card => `<article class="panel card-row">
    <div class="row"><h3>${esc(card.question)}</h3><small>${dueText(card)}</small></div>
    <p>${esc(card.answer)}</p>
    <div class="row"><div>${card.tags.map(tag => '<span class="tag">' + esc(tag) + '</span>').join('')}</div>
    ${actions(btn('Изменить','card','ghost',card.id) + btn('Удалить','delete-card','danger',card.id))}</div></article>`).join('');
}
function reviewPage(state, deckId, deck) {
  if (deckId && !deck) return empty('Колода не найдена. ' + link('К колодам','decks','ghost'));
  if (!session) {
    const due = queue(state, deckId);
    return `<section class="study"><div class="heading"><h1>Повторение</h1><p class="muted">${esc(deck?.name ?? 'Все колоды')}</p></div>
      <div class="panel"><div class="study-text">${due.length ? 'Карточки на сегодня: ' + due.length : 'На сегодня всё'}</div>
      ${due.length ? 'Впишите свой ответ или сразу откройте ответ карточки.' : 'Добавьте новые карточки или вернитесь, когда подойдёт срок.'}</div>
      ${due.length ? btn('Начать сессию','start') : link('К колодам','decks','ghost')}</section>`;
  }
  const card = session.cards[session.index];
  if (!card) return `<section class="study"><h1>Сессия завершена</h1><div class="panel"><p class="study-text">Оценено карточек: ${session.index}</p>
    <p>Оценка «Легко»: ${session.easy}</p></div>${link('Открыть статистику','stats')} ${btn('К очереди','reset','ghost')}</section>`;
  return `<section class="study"><div class="row heading"><h2>Повторение</h2><small>${session.index + 1} из ${session.cards.length}</small></div>
    <div class="progress" aria-hidden="true"><span style="width:${session.index * 100 / session.cards.length}%"></span></div>
    <div class="panel"><small>${esc(card.deckName)}</small><p class="study-text">${esc(card.question)}</p>
    ${session.revealed ? `<div class="answer-pair">
      ${session.answer ? `<section><h3>Ваш ответ</h3><p class="answer-text">${esc(session.answer)}</p></section>` : ''}
      <section><h3>Ответ карточки</h3><p class="answer-text">${esc(card.answer)}</p></section>
    </div>` : `<form id="review-answer" class="form">
      <label for="written-answer">Ваш ответ<textarea id="written-answer" name="answer" rows="3" maxlength="1200"></textarea></label>
      <div class="actions"><button type="submit">Показать ответ</button></div>
    </form>`}</div>
    ${session.revealed ? actions(ratings.map(rating => btn(rating.name, 'rate', rating.id === 'easy' ? '' : 'ghost', rating.id)).join('')) : ''}
    </section>`;
}
function statsPage(state) {
  const info = stats(state.events);
  const max = Math.max(1, ...info.days.map(day => day.total));
  const graph = info.days.map(day => `<div class="bar"><small>${day.total}</small><i style="height:${day.total * 58 / max}px" aria-hidden="true"></i><small>${day.label}</small></div>`).join('');
  return `<section><div class="heading"><h1>Статистика</h1><p class="muted">Результаты ваших повторений</p></div>
  <div class="metrics">${metric(info.total,'Повторения')}${metric(info.sessions,'Учебные сессии')}${metric(info.share === null ? '—' : info.share + '%','Оценка «Легко»')}</div>
  <div class="panel"><h2>Последние 7 дней</h2><div class="chart">${graph}</div></div>
  <div class="stack stats-decks"><h2>По колодам</h2>${state.decks.map(deck => {
    const events = state.events.filter(event => event.deckId === deck.id);
    const learned = new Set(events.map(event => event.cardId)).size;
    const share = deck.cards.length ? Math.round(learned * 100 / deck.cards.length) : 0;
    return `<article class="panel"><h3>${esc(deck.name)}</h3><div class="progress" aria-hidden="true"><span style="width:${share}%"></span></div>
    <p class="muted">Повторено карточек: ${learned} из ${deck.cards.length} · Всего оценок: ${events.length}</p></article>`;
  }).join('') || empty('Добавьте колоду, чтобы увидеть прогресс.')}</div></section>`;
}

function form(fields, label = 'Сохранить') {
  return '<form class="form">' + fields + actions('<button type="submit">' + label + '</button>') + '</form>';
}
function value(field, name) {
  const element = field.elements.namedItem(name);
  const result = element.value.trim();
  if (element.required && !result) {
    element.focus();
    throw new Error('Заполните обязательные поля.');
  }
  return result;
}
function submit(handler) {
  dialogBody.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    try { handler(event.currentTarget); } catch (error) { notify(error.message); }
  });
}
function finish(message) {
  dialog.close();
  render();
  notify(message);
}
function openDeck(deck) {
  showDialog(deck ? 'Редактировать колоду' : 'Новая колода', form(
    '<label>Название<input name="name" required maxlength="90" value="' + esc(deck?.name) + '"></label>' +
    '<label>Описание<textarea name="description" maxlength="280">' + esc(deck?.description) + '</textarea></label>'));
  submit(field => {
    saveDeck(deck?.id, value(field, 'name'), value(field, 'description'));
    finish('Колода сохранена.');
  });
}
function openCard(deck, card) {
  showDialog(card ? 'Редактировать карточку' : 'Новая карточка', form(
    '<label>Вопрос<textarea name="question" required maxlength="350">' + esc(card?.question) + '</textarea></label>' +
    '<label>Ответ<textarea name="answer" required maxlength="1200">' + esc(card?.answer) + '</textarea></label>' +
    '<label>Теги через запятую<input name="tags" maxlength="140" value="' + esc(card?.tags.join(', ')) + '"></label>'));
  submit(field => {
    const tags = [...new Set(value(field, 'tags').split(',').map(tag => tag.trim()).filter(Boolean))].slice(0,8);
    saveCards(deck.id, [{question:value(field,'question'), answer:value(field,'answer'), tags}], card?.id);
    finish('Карточка сохранена.');
  });
}
function openGenerator(deck, source = '') {
  showDialog('Карточки из текста', form('<label>Конспект<textarea name="source" required rows="7" maxlength="16000" placeholder="Например: CSS — язык стилей">' + esc(source) +
    '</textarea></label><p class="muted">По одной записи на строку. Формат «Термин — определение» или «Вопрос? Ответ».</p>', 'Создать черновики'));
  submit(field => {
    const text = value(field,'source');
    const drafts = generate(text);
    if (!drafts.length) throw new Error('Добавьте строку с определением или вопросом и ответом.');
    showDialog('Выберите карточки', form('<div class="preview">' + drafts.map((draft, index) =>
      '<label><input type="checkbox" name="draft" value="' + index + '" checked><span><b>' + esc(draft.question) + '</b><br>' + esc(draft.answer) + '</span></label>').join('') +
      '</div>' + btn('Вернуться к тексту','generator-back','ghost'), 'Сохранить выбранные'));
    dialogBody.querySelector('[data-action="generator-back"]').onclick = () => openGenerator(deck, text);
    submit(preview => {
      const selected = new FormData(preview).getAll('draft').map(index => drafts[Number(index)]);
      if (!selected.length) throw new Error('Выберите хотя бы одну карточку.');
      saveCards(deck.id, selected);
      finish('Добавлено карточек: ' + selected.length);
    });
  });
}
function confirmDelete(title, description, handler) {
  showDialog(title, form('<p>' + description + '</p>', 'Удалить'));
  submit(handler);
}
view.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const {action, value: selected} = control.dataset;
  try {
    const state = read();
    const [, deckId] = parts();
    const deck = state.decks.find(item => item.id === deckId);
    const card = deck?.cards.find(item => item.id === selected);
    switch (action) {
      case 'deck': openDeck(deck); break;
      case 'card': openCard(deck, card); break;
      case 'generate': openGenerator(deck); break;
      case 'delete-card':
        confirmDelete('Удалить карточку?', 'Сохранившиеся оценки этой карточки тоже будут удалены.', () => {
          removeCard(deck.id, card.id); finish('Карточка удалена.');
        });
        break;
      case 'delete-deck':
        confirmDelete('Удалить колоду?', 'Карточки и история повторений этой колоды будут удалены.', () => {
          removeDeck(deck.id); dialog.close(); location.hash = 'decks'; notify('Колода удалена.');
        });
        break;
      case 'start':
        session = {id:id(), cards:queue(state, deckId), index:0, easy:0, revealed:false, answer:''};
        render();
        view.querySelector('#written-answer')?.focus();
        break;
      case 'rate': {
        if (!session.revealed) break;
        const active = session.cards[session.index];
        rate(active.deckId, active.id, selected, session.id);
        session.index++;
        session.easy += Number(selected === 'easy');
        session.revealed = false;
        session.answer = '';
        render();
        view.querySelector('#written-answer, .study a')?.focus();
        break;
      }
      case 'reset': session = null; render(); break;
    }
  } catch (error) { notify(error.message); }
});
view.addEventListener('submit', event => {
  if (event.target.id !== 'review-answer') return;
  event.preventDefault();
  session.answer = new FormData(event.target).get('answer').trim();
  session.revealed = true;
  render();
  view.querySelector('[data-action="rate"]')?.focus();
});
view.addEventListener('input', event => {
  if (event.target.type !== 'search') return;
  filter = event.target.value;
  const state = read();
  const deck = state.decks.find(item => item.id === parts()[1]);
  document.querySelector('#results').innerHTML = deck ? cardResults(deck) : deckResults(state);
});
dialog.querySelector('.close').onclick = () => dialog.close();
window.addEventListener('hashchange', () => { filter = ''; session = null; render(); });
window.addEventListener('storage', () => { if (!session && !dialog.open) render(); });
render();
