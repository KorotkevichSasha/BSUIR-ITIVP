import { MEDIA_TYPES } from './data.js';
import { ArrowUpRight } from 'lucide-react';
import { mediaLink } from '../../lib/api.js';
import PostComments from './PostComments.jsx';

export default function PostCard({ post, onEdit, onDelete, disabled, accountId, onComment }) {
  const url = mediaLink(post.mediaUrl);
  const localMedia = url && post.mediaUrl.startsWith('/media/');
  return (
    <article className="post-card" aria-label={post.title}>
      {localMedia && (post.mediaType === 'video'
        ? <video className="media-preview" src={url} controls preload="metadata" aria-label={post.title} />
        : <img className="media-preview" src={url} loading="lazy" alt={post.title} />)}
      <div className="card-top">
        <span className={`type-badge ${post.mediaType}`}>{MEDIA_TYPES[post.mediaType]}</span>
        <span className="game-name">{post.game}</span>
        {post.pending && <span className="pending-badge" role="status">Отправляется…</span>}
      </div>
      <h3>{post.title}</h3>
      <p className="description">{post.description}</p>
      {url && <a className="media-link icon-link" href={url} target="_blank" rel="noreferrer noopener">Открыть материал <ArrowUpRight size={15} aria-hidden="true" /></a>}
      <div className="card-bottom">
        <time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleString('ru-RU')}</time>
        <div className="card-actions">
          <button type="button" disabled={disabled} onClick={() => onEdit(post)} aria-label={`Изменить: ${post.title}`}>Изменить</button>
          <button type="button" disabled={disabled} className="danger" onClick={() => onDelete(post.id)}
            aria-label={`Удалить: ${post.title}`}>Удалить</button>
        </div>
      </div>
      <PostComments post={post} accountId={accountId} onComment={onComment} disabled={disabled} />
    </article>
  );
}
