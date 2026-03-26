/**
 * Renders a single message bubble
 * Handles both user and assistant messages
 * Supports emoji-rich and formatted text
 */
export default function MessageBubble({ message }) {
  const { from, text, isError = false } = message;
  const isUser = from === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className="max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap"
        style={
          isError ?
            {
              background: 'rgba(220, 38, 38, 0.1)',
              color: '#dc2626',
              border: '1px solid rgba(220, 38, 38, 0.3)',
            }
          : isUser ?
            {
              background: 'var(--teal-dim)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border)',
            }
          : {
              background: 'var(--surface)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-dim)',
            }
        }
      >
        {/* Preserve newlines and support emoji */}
        {text.split('\n').map((line, idx) => (
          <span key={idx}>
            {line}
            {idx < text.split('\n').length - 1 && <br />}
          </span>
        ))}
      </div>
    </div>
  );
}
