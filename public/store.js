const key = 'flashcards-v1';
export const id = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const demo = [
  ['Основы веб-разработки', 'Структура, оформление и логика веб-страниц.', [
    ['Для чего нужен HTML?', 'HTML описывает структуру страницы и её элементы.'],
    ['Что задаёт CSS?', 'CSS задаёт внешний вид и расположение элементов.'],
    ['Что такое DOM?', 'Объектная модель документа, через которую код работает со страницей.']
  ]],
  ['English для IT', 'Термины, которые встречаются в проектах и документации.', [
    ['Repository', 'Репозиторий — хранилище файлов проекта и истории изменений.'],
    ['Deployment', 'Развёртывание — публикация новой версии приложения.'],
    ['Browser', 'Браузер — программа для просмотра веб-страниц.']
  ]]
];
export function read() {
  const saved = localStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  return {decks: demo.map(([name, description, pairs], index) => ({
    id: 'demo-' + index, name, description,
    cards: pairs.map(([question, answer], row) => ({id: 'demo-' + index + '-' + row, question, answer, tags: [], due: 0}))
  })), events: []};
}
export function update(change) {
  const state = read();
  change(state);
  localStorage.setItem(key, JSON.stringify(state));
  return state;
}
