import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Button, Icon, IconButton } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

const EMOJI_CATEGORIES = [
  {
    name: 'Harvest & Farm',
    emojis: ['🌾', '🥦', '🍅', '🥕', '🌽', '🍎', '🚜', '🌱', '🥔', '🧅', '🥬', '🧺'],
  },
  {
    name: 'Reactions & Gestures',
    emojis: ['👍', '❤️', '😊', '🙏', '🔥', '👏', '🤝', '🎉', '💯', '✨', '👋', '⭐'],
  },
];

interface Props {
  onSend: (text: string) => void;
  onSendFile: (file: File, type: 'image' | 'video' | 'audio' | 'document') => void;
  disabled?: boolean;
  sending?: boolean;
  replyTo?: { id: number; content: string; sender_name: string } | null;
  editingMessage?: { id: number; content: string } | null;
  onCancelReply?: () => void;
  onCancelEdit?: () => void;
  onTyping?: (isTyping: boolean) => void;
}

export const ChatInput: React.FC<Props> = ({
  onSend,
  onSendFile,
  disabled,
  sending,
  replyTo,
  editingMessage,
  onCancelReply,
  onCancelEdit,
  onTyping,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [stagedFile, setStagedFile] = useState<{
    file: File;
    previewUrl?: string;
    type: 'image' | 'video' | 'audio' | 'document';
  } | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [prevEditingId, setPrevEditingId] = useState<number | null>(null);

  // Sync with editing state during render
  if (editingMessage && editingMessage.id !== prevEditingId) {
    setPrevEditingId(editingMessage.id);
    setText(editingMessage.content);
  } else if (!editingMessage && prevEditingId !== null) {
    setPrevEditingId(null);
  }

  useEffect(() => {
    if (editingMessage) {
      textRef.current?.focus();
    }
  }, [editingMessage]);

  useEffect(() => {
    if (replyTo) {
      textRef.current?.focus();
    }
  }, [replyTo]);

  // Handle typing state propagation
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);

    if (onTyping) {
      onTyping(true);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        onTyping(false);
      }, 2000);
    }
  };

  // Click outside & Escape to close emoji picker
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as Node)) {
        setShowEmoji(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowEmoji(false);
      }
    };
    if (showEmoji) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showEmoji]);

  // Adjust textarea height dynamically
  const adjustHeight = useCallback(() => {
    if (textRef.current) {
      textRef.current.style.height = 'auto';
      textRef.current.style.height = `${Math.min(textRef.current.scrollHeight, 128)}px`;
    }
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [text, adjustHeight]);

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const submit = () => {
    const trimmed = text.trim();

    // If there is a staged file, send the file
    if (stagedFile) {
      onSendFile(stagedFile.file, stagedFile.type);
      if (trimmed) {
        // Send companion text caption right after
        setTimeout(() => onSend(trimmed), 100);
      }
      setStagedFile(null);
      setText('');
      setShowEmoji(false);
      if (onTyping) onTyping(false);
      return;
    }

    if (!trimmed || sending || disabled) return;

    onSend(trimmed);
    setText('');
    setShowEmoji(false);
    if (onTyping) onTyping(false);
    if (textRef.current) textRef.current.style.height = 'auto';
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const mime = file.type;
    let type: 'image' | 'video' | 'audio' | 'document' = 'document';
    let previewUrl: string | undefined;

    if (mime.startsWith('image/')) {
      type = 'image';
      previewUrl = URL.createObjectURL(file);
    } else if (mime.startsWith('video/')) {
      type = 'video';
    } else if (mime.startsWith('audio/')) {
      type = 'audio';
    }

    setStagedFile({ file, type, previewUrl });
    e.target.value = '';
  };

  const removeStagedFile = () => {
    if (stagedFile?.previewUrl) {
      URL.revokeObjectURL(stagedFile.previewUrl);
    }
    setStagedFile(null);
  };

  const appendEmoji = (emoji: string) => {
    setText((prev) => prev + emoji);
    setShowEmoji(false);
    textRef.current?.focus();
  };

  return (
    <div className="relative w-full">
      {/* Reply Banner */}
      <AnimatePresence>
        {replyTo && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            className="flex items-center gap-3 px-3.5 py-2 mb-2 bg-surface-container border border-outline-variant rounded-[var(--radius-card)] overflow-hidden"
          >
            <div className="flex-1 border-l-4 border-primary pl-2.5 min-w-0">
              <p
                style={{ font: 'var(--type-caption)', fontWeight: 600 }}
                className="text-primary truncate"
              >
                Replying to {replyTo.sender_name}
              </p>
              <p
                style={{ font: 'var(--type-caption)' }}
                className="text-on-surface-variant truncate"
              >
                {replyTo.content}
              </p>
            </div>
            <IconButton
              icon="close"
              onClick={onCancelReply}
              title="Cancel reply"
              aria-label="Cancel reply"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Editing Message Banner */}
      <AnimatePresence>
        {editingMessage && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            className="flex items-center gap-3 px-3.5 py-2 mb-2 bg-secondary-container/70 border border-outline-variant rounded-[var(--radius-card)] overflow-hidden"
          >
            <div className="flex-1 border-l-4 border-primary pl-2.5 min-w-0">
              <p
                style={{ font: 'var(--type-caption)', fontWeight: 600 }}
                className="text-on-secondary-container"
              >
                Editing message
              </p>
              <p
                style={{ font: 'var(--type-caption)' }}
                className="text-on-secondary-container/80 truncate"
              >
                {editingMessage.content}
              </p>
            </div>
            <IconButton
              icon="close"
              onClick={onCancelEdit}
              title="Cancel edit"
              aria-label="Cancel edit"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Staged File Preview Banner */}
      <AnimatePresence>
        {stagedFile && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            className="p-3 bg-surface-container border border-outline-variant rounded-[var(--radius-card)] mb-2 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              {stagedFile.previewUrl ? (
                <img
                  src={stagedFile.previewUrl}
                  alt="Attachment preview"
                  className="h-12 w-12 rounded-[var(--radius-sm)] object-cover border border-outline-variant shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <Icon name={stagedFile.type === 'document' ? 'description' : 'image'} />
                </div>
              )}
              <div className="min-w-0">
                <p
                  style={{ font: 'var(--type-label)', fontWeight: 500 }}
                  className="text-on-surface truncate max-w-[200px] min-[600px]:max-w-xs"
                >
                  {stagedFile.file.name}
                </p>
                <p
                  style={{ font: 'var(--type-caption)' }}
                  className="text-on-surface-variant tabular-nums"
                >
                  {(stagedFile.file.size / 1024).toFixed(1)} KB • Ready to send
                </p>
              </div>
            </div>
            <IconButton
              icon="close"
              onClick={removeStagedFile}
              title="Remove file"
              aria-label="Remove attached file"
              className="text-on-surface-variant hover:text-error shrink-0"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Emoji Picker Popover */}
      <AnimatePresence>
        {showEmoji && (
          <div
            ref={emojiPickerRef}
            className="absolute bottom-full mb-3 left-0 min-[600px]:left-2 z-50 w-72 min-[600px]:w-80"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
              className="bg-surface rounded-[var(--radius-lg)] shadow-e2 p-3 border border-outline-variant"
            >
              <div className="space-y-3">
                {EMOJI_CATEGORIES.map((cat) => (
                  <div key={cat.name}>
                    <p
                      style={{ font: 'var(--type-caption)', fontWeight: 600 }}
                      className="uppercase tracking-wider text-on-surface-variant mb-1 px-1"
                    >
                      {cat.name}
                    </p>
                    <div className="grid grid-cols-6 gap-1">
                      {cat.emojis.map((e) => (
                        <button
                          key={e}
                          type="button"
                          style={{ font: 'var(--type-title)' }}
                          className="h-10 w-10 rounded-[var(--radius-sm)] hover:bg-surface-variant transition-colors flex items-center justify-center state focus-ring cursor-pointer"
                          onClick={() => appendEmoji(e)}
                          aria-label={`Insert emoji ${e}`}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Input Control Bar */}
      <div
        className={cn(
          'flex items-end gap-1.5 px-2 py-1.5 rounded-[var(--radius-xl)] bg-surface-container border border-outline-variant focus-within:border-primary focus-within:bg-surface transition-colors'
        )}
      >
        <IconButton
          icon="mood"
          selected={showEmoji}
          onClick={() => setShowEmoji((v) => !v)}
          title="Insert emoji"
          aria-label="Insert emoji"
        />

        <IconButton
          icon="attach_file"
          onClick={() => fileRef.current?.click()}
          title="Attach photo or document"
          aria-label="Attach photo or document"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          className="hidden"
          onChange={handleFile}
        />

        <textarea
          ref={textRef}
          value={text}
          onChange={handleInputChange}
          onKeyDown={handleKey}
          rows={1}
          aria-label="Type your message"
          placeholder={
            stagedFile ? 'Add a caption… (optional)' : 'Type a message… (Enter to send)'
          }
          className="flex-1 min-w-0 resize-none bg-transparent py-2.5 px-1.5 text-on-surface placeholder:text-on-surface-variant focus:outline-none max-h-32 overflow-y-auto custom-scrollbar"
          style={{ minHeight: 40, font: 'var(--type-body)' }}
          disabled={disabled}
        />

        <Button
          type="button"
          variant="primary"
          size="icon"
          onClick={submit}
          disabled={(!text.trim() && !stagedFile) || sending || disabled}
          isLoading={sending}
          title="Send message"
          aria-label="Send message"
          className="shrink-0"
        >
          <Icon name="send" size="sm" />
        </Button>
      </div>
    </div>
  );
};
