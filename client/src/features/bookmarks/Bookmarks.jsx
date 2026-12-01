import { useEffect, useState } from 'react';
import { deleteBookmark, fetchBookmarks, mediaLink, saveBookmark } from '../../lib/api.js';

const empty = { title: '', url: '', note: '' };

export default function Bookmarks({ onUnauthorized }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [id, setId] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetchBookmarks(controller.signal).then(setItems).catch(cause => {
      if (controller.signal.aborted) return;
      if (cause.status === 401) onUnauthorized();
      else setError(cause.message);
    }).finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [onUnauthorized]);

  function reset() { setId(null); setForm(empty); }
  async function change(operation) {
    setBusy(true);
    setError('');
    try { await operation(); }
    catch (cause) {
      if (cause.status === 401) onUnauthorized();
      else setError(cause.message);
    } finally { setBusy(false); }
  }

  return <section>
    <a href="/">← К публикациям</a>
    <h1>Мои закладки</h1>
    {error && <p role="alert" className="notice error">{error}</p>}
    <div className="workspace">
      <form className="panel form-panel" onSubmit={event => {
        event.preventDefault();
        change(async () => {
          const saved = await saveBookmark(id, form);
          setItems(previous => id ? previous.map(item => item._id === id ? saved : item) : [saved, ...previous]);
          reset();
        });
      }}>
        <fieldset disabled={busy}>
          <label>Название закладки<input value={form.title} maxLength={120} required onChange={event => setForm({ ...form, title: event.target.value })} /></label>
          <label>Ссылка на материал<input value={form.url} maxLength={500} required onChange={event => setForm({ ...form, url: event.target.value })} /></label>
          <label>Заметка<textarea value={form.note} maxLength={300} onChange={event => setForm({ ...form, note: event.target.value })} /></label>
          <button className="primary">{id ? 'Сохранить закладку' : 'Добавить закладку'}</button>
          {id && <button type="button" onClick={reset}>Отмена</button>}
        </fieldset>
      </form>
      <div className="post-list" aria-busy={busy}>
        {!busy && !error && !items.length && <p>У вас пока нет закладок.</p>}
        {items.map(item => <article className="post-card" key={item._id}>
          <h2>{item.title}</h2>
          {item.note && <p>{item.note}</p>}
          <a href={mediaLink(item.url)} target="_blank" rel="noreferrer">Открыть материал</a>
          <div className="card-actions">
            <button type="button" disabled={busy} onClick={() => {
              setId(item._id); setForm({ title: item.title, url: item.url, note: item.note });
            }}>Изменить закладку</button>
            <button type="button" disabled={busy} className="danger" onClick={() => change(async () => {
              await deleteBookmark(item._id);
              setItems(previous => previous.filter(entry => entry._id !== item._id));
              if (id === item._id) reset();
            })}>Удалить закладку</button>
          </div>
        </article>)}
      </div>
    </div>
  </section>;
}
