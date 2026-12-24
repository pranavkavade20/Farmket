import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { AppIcon, Button, IconButton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';

const EMOJI_CATEGORIES = [
  {
    nameKey: 'chat.emojiHarvestFarm',
    emojis: ['🌾', '🥦', '🍅', '🥕', '🌽', '🍎', '🚜', '🌱', '🥔', '🧅', '🥬', '🧺'],
  },
  {
    nameKey: 'chat.emojiReactionsGestures',
    emojis: ['👍', '❤️', '😊', '🙏', '🔥', '👏', '🤝', '🎉', '💯', '✨', '👋', '⭐'],
  },
];

export interface ChatInputProps {
  onSend: (text: string) => void;
  onSendFile: (
    file: File,
    type: 'image' | 'video' | 'audio' | 'document',
    caption?: string
  ) => void;
  disabled?: boolean;
  sending?: boolean;
  replyTo?: { id: number; content: string; sender_name: string } | null;
  editingMessage?: { id: number; content: string } | null;
  onCancelReply?: () => void;
  onCancelEdit?: () => void;
  onTyping?: (isTyping: boolean) => void;
}

export const ChatInput: React.FC<ChatInputProps> = ({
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
  const { t } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [text, setText] = useState(() => editingMessage?.content ?? '');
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
  const stagedPreviewUrlRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    stagedPreviewUrlRef.current = stagedFile?.previewUrl;
  }, [stagedFile?.previewUrl]);

  useEffect(() => {
    return () => {
      if (stagedPreviewUrlRef.current) {
        URL.revokeObjectURL(stagedPreviewUrlRef.current);
      }
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (editingMessage || replyTo) {
      textRef.current?.focus();
    }
  }, [editingMessage, replyTo]);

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

  useEffect(() => {
    if (!showEmoji) return;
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
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showEmoji]);

  const adjustHeight = useCallback(() => {
    if (textRef.current) {
      textRef.current.style.height = 'auto';
      textRef.current.style.height = `${Math.min(textRef.current.scrollHeight, 128)}px`;
    }
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [text, adjustHeight]);

  const stopTypingEmission = () => {
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (onTyping) {
      onTyping(false);
    }
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const removeStagedFile = () => {
    if (stagedFile?.previewUrl) {
      URL.revokeObjectURL(stagedFile.previewUrl);
    }
    setStagedFile(null);
  };

  const submit = () => {
    if (sending || disabled) return;
    const trimmed = text.trim();

    if (stagedFile) {
      onSendFile(stagedFile.file, stagedFile.type, trimmed || undefined);
      if (stagedFile.previewUrl) {
        URL.revokeObjectURL(stagedFile.previewUrl);
      }
      setStagedFile(null);
      setText('');
      setShowEmoji(false);
      stopTypingEmission();
      if (textRef.current) textRef.current.style.height = 'auto';
      return;
    }

    if (!trimmed) return;

    onSend(trimmed);
    setText('');
    setShowEmoji(false);
    stopTypingEmission();
    if (textRef.current) textRef.current.style.height = 'auto';
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (stagedFile?.previewUrl) {
      URL.revokeObjectURL(stagedFile.previewUrl);
    }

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
  };

  const appendEmoji = (emoji: string) => {
    setText((prev) => prev + emoji);
    setShowEmoji(false);
    textRef.current?.focus();
  };

  return (
    <div className="relative w-full">
      <AnimatePresence>
        {replyTo && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            className="flex items-center gap-[var(--space-3)] px-3.5 py-2 mb-2 bg-surface-container border border-outline-variant rounded-[var(--radius-card)] overflow-hidden"
          >
            <div className="flex-1 border-l-4 border-primary pl-2.5 min-w-0">
              <p className="type-caption font-semibold text-primary truncate m-0">
                {t('messages.replyingTo', { name: replyTo.sender_name })}
              </p>
              <p className="type-caption text-on-surface-variant truncate m-0">
                {replyTo.content}
              </p>
            </div>
            <IconButton
              icon="close"
              label={t('messages.cancelReplyAria')}
              onClick={onCancelReply}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingMessage && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            className="flex items-center gap-[var(--space-3)] px-3.5 py-2 mb-2 bg-secondary-container/70 border border-outline-variant rounded-[var(--radius-card)] overflow-hidden"
          >
            <div className="flex-1 border-l-4 border-primary pl-2.5 min-w-0">
              <p className="type-caption font-semibold text-on-secondary-container m-0">
                {t('messages.editingMessage')}
              </p>
              <p className="type-caption text-on-secondary-container/80 truncate m-0">
                {editingMessage.content}
              </p>
            </div>
            <IconButton
              icon="close"
              label={t('messages.cancelEditAria')}
              onClick={() => {
                setText('');
                onCancelEdit?.();
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {stagedFile && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            className="p-[var(--space-3)] bg-surface-container border border-outline-variant rounded-[var(--radius-card)] mb-2 flex items-center justify-between gap-[var(--space-3)]"
          >
            <div className="flex items-center gap-[var(--space-3)] min-w-0">
              {stagedFile.previewUrl ? (
                <img
                  src={stagedFile.previewUrl}
                  alt={t('mediaUpload.attachmentPreviewAlt')}
                  className="h-12 w-12 rounded-[var(--radius-sm)] object-cover border border-outline-variant shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <AppIcon
                    name={
                      stagedFile.type === 'document'
                        ? 'file-text'
                        : stagedFile.type === 'audio'
                        ? 'mic'
                        : 'image'
                    }
                    size="md"
                  />
                </div>
              )}
              <div className="min-w-0">
                <p className="type-label font-medium text-on-surface truncate max-w-[200px] min-[600px]:max-w-xs m-0">
                  {stagedFile.file.name}
                </p>
                <p className="type-caption text-on-surface-variant tabular-nums m-0">
                  {t('mediaUpload.readyToSend', {
                    size: (stagedFile.file.size / 1024).toFixed(1),
                  })}
                </p>
              </div>
            </div>
            <IconButton
              icon="close"
              label={t('mediaUpload.removeFileAria')}
              onClick={removeStagedFile}
              className="text-on-surface-variant hover:text-error shrink-0"
            />
          </motion.div>
        )}
      </AnimatePresence>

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
              className="bg-surface rounded-[var(--radius-lg)] shadow-e2 p-[var(--space-3)] border border-outline-variant"
            >
              <div className="space-y-3">
                {EMOJI_CATEGORIES.map((cat) => (
                  <div key={cat.nameKey}>
                    <p className="type-caption font-semibold uppercase tracking-wider text-on-surface-variant mb-1 px-1 m-0">
                      {t(cat.nameKey)}
                    </p>
                    <div className="grid grid-cols-6 gap-1">
                      {cat.emojis.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          className="type-title h-10 w-10 rounded-[var(--radius-sm)] hover:bg-surface-variant transition-colors flex items-center justify-center state focus-ring cursor-pointer"
                          onClick={() => appendEmoji(emoji)}
                          aria-label={t('chat.insertEmojiItemAria', { emoji })}
                        >
                          {emoji}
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

      <div className="flex items-end gap-1.5 px-2 py-1.5 rounded-[var(--radius-xl)] bg-surface-container border border-outline-variant focus-within:border-primary focus-within:bg-surface transition-colors">
        <IconButton
          icon="smile"
          label={t('chat.insertEmojiAria')}
          selected={showEmoji}
          onClick={() => setShowEmoji((prev) => !prev)}
        />

        <IconButton
          icon="paperclip"
          label={t('mediaUpload.attachAria')}
          onClick={() => fileRef.current?.click()}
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
          aria-label={t('messages.typeAria')}
          placeholder={
            stagedFile ? t('messages.captionPlaceholder') : t('messages.typePlaceholder')
          }
          className="type-body flex-1 min-w-0 min-h-10 resize-none bg-transparent py-2.5 px-1.5 text-on-surface placeholder:text-on-surface-variant focus:outline-none max-h-32 overflow-y-auto custom-scrollbar"
          disabled={disabled}
        />

        <Button
          type="button"
          variant="primary"
          size="icon"
          onClick={submit}
          disabled={(!text.trim() && !stagedFile) || sending || disabled}
          isLoading={sending}
          title={t('messages.sendAria')}
          aria-label={t('messages.sendAria')}
          className="shrink-0"
        >
          <AppIcon name="send" size="sm" />
        </Button>
      </div>
    </div>
  );
};
