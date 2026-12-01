import { useState } from 'react';

export default function PostComments({ post, accountId, onComment, disabled }) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(null);
  const comments = post.comments ?? [];

  function reset() {
    setEditing(null);
    setText('');
  }

  async function submit(event) {
    event.preventDefault();
    if (text.trim() && await onComment(post.id, editing, text)) reset();
  }

  return <details className="post-comments">
    <summary>Комментарии ({comments.length})</summary>
    <ul>
      {comments.map(comment => <li key={comment._id}>
        <strong>{comment.author}</strong><p>{comment.text}</p>
        {accountId && comment.authorId === accountId && <div className="card-actions">
          <button type="button" disabled={disabled} onClick={() => { setEditing(comment._id); setText(comment.text); }}>Править комментарий</button>
          <button type="button" className="danger" disabled={disabled} onClick={async () => {
            if (await onComment(post.id, comment._id) && editing === comment._id) reset();
          }}>Удалить комментарий</button>
        </div>}
      </li>)}
    </ul>
    <form onSubmit={submit}>
      <label>{editing ? 'Редактирование комментария' : 'Новый комментарий'}
        <textarea value={text} onChange={event => setText(event.target.value)} maxLength={1000}
          rows={2} required disabled={disabled || !accountId} />
      </label>
      <div className="card-actions">
        <button type="submit" disabled={disabled || !accountId || !text.trim()}>{editing ? 'Сохранить комментарий' : 'Добавить комментарий'}</button>
        {editing && <button type="button" disabled={disabled} onClick={reset}>Отмена</button>}
      </div>
    </form>
  </details>;
}
