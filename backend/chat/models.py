from django.db import models
from accounts.models import User
from django.db.models import Q
from django.db.models.signals import post_save
from django.dispatch import receiver

class Conversation(models.Model):
    participants = models.ManyToManyField(User, related_name='conversations')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_group = models.BooleanField(default=False)
    group_name = models.CharField(max_length=200, blank=True)
    group_icon = models.ImageField(upload_to='chat/group_icons/', blank=True, null=True)
    
    class Meta:
        ordering = ['-updated_at']
    
    def __str__(self):
        if self.is_group:
            return f"Group: {self.group_name}"
        return f"Conversation {self.id}"
    
    @property
    def last_message(self):
        return self.messages.first()
    
    def get_other_participant(self, user):
        return self.participants.exclude(id=user.id).first()
    
    def unread_count(self, user):
        return self.messages.filter(~Q(sender=user), is_read=False).count()

class Message(models.Model):
    MESSAGE_TYPE_CHOICES = (
        ('text', 'Text'),
        ('image', 'Image'),
        ('video', 'Video'),
        ('audio', 'Audio'),
        ('document', 'Document'),
        ('location', 'Location'),
    )
    
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_messages')
    message_type = models.CharField(max_length=20, choices=MESSAGE_TYPE_CHOICES, default='text')
    content = models.TextField(blank=True)
    
    # Media files
    image = models.ImageField(upload_to='chat/images/', blank=True, null=True)
    video = models.FileField(upload_to='chat/videos/', blank=True, null=True)
    audio = models.FileField(upload_to='chat/audio/', blank=True, null=True)
    document = models.FileField(upload_to='chat/documents/', blank=True, null=True)
    original_filename = models.CharField(max_length=255, blank=True, default='')
    file_size = models.PositiveBigIntegerField(null=True, blank=True)
    client_message_id = models.CharField(max_length=64, null=True, blank=True)
    
    # Location data
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    location_name = models.CharField(max_length=200, blank=True)
    
    # Message metadata
    is_read = models.BooleanField(default=False)
    is_edited = models.BooleanField(default=False)
    is_deleted = models.BooleanField(default=False)
    deleted_for_everyone = models.BooleanField(default=False)
    
    # Reply to message
    reply_to = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='replies')
    
    # Delivery status
    delivered_at = models.DateTimeField(null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['conversation', '-created_at']),
            models.Index(fields=['sender', '-created_at']),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['conversation', 'sender', 'client_message_id'],
                condition=Q(client_message_id__isnull=False) & ~Q(client_message_id=''),
                name='uniq_chat_msg_client_id_per_sender',
            ),
        ]

    def save(self, *args, **kwargs):
        if self.client_message_id is not None:
            stripped = self.client_message_id.strip()
            self.client_message_id = stripped[:64] if stripped else None
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"Message from {self.sender.username} - {self.message_type}"

    def get_attachment_field(self):
        if self.message_type == 'image' and self.image:
            return self.image
        elif self.message_type == 'video' and self.video:
            return self.video
        elif self.message_type == 'audio' and self.audio:
            return self.audio
        elif self.message_type == 'document' and self.document:
            return self.document
        return None

    @property
    def has_attachment(self):
        return bool(self.get_attachment_field())
    
    @property
    def file_url(self):
        if self.is_deleted or self.deleted_for_everyone:
            return None
        if self.has_attachment and self.pk:
            return f'/api/chat/messages/{self.pk}/attachment/'
        return None
    
    @property
    def file_name(self):
        if self.is_deleted or self.deleted_for_everyone:
            return None
        if self.original_filename:
            return self.original_filename
        field = self.get_attachment_field()
        if field and field.name:
            return field.name.split('/')[-1]
        return None

class MessageReceipt(models.Model):
    """Track message delivery and read status for each recipient"""
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name='receipts')
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    delivered_at = models.DateTimeField(null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        unique_together = ('message', 'user')
    
    def __str__(self):
        return f"Receipt for {self.message.id} - {self.user.username}"

class TypingStatus(models.Model):
    """Track who is typing in a conversation"""
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name='typing_statuses')
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    is_typing = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        unique_together = ('conversation', 'user')
    
    def __str__(self):
        return f"{self.user.username} typing in {self.conversation.id}"

class MessageReaction(models.Model):
    """WhatsApp-style reactions to messages"""
    REACTION_CHOICES = (
        ('👍', 'Thumbs Up'),
        ('❤️', 'Heart'),
        ('😂', 'Laugh'),
        ('😮', 'Wow'),
        ('😢', 'Sad'),
        ('🙏', 'Pray'),
    )
    
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name='reactions')
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    reaction = models.CharField(max_length=10, choices=REACTION_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ('message', 'user')
    
    def __str__(self):
        return f"{self.user.username} reacted {self.reaction} "

@receiver(post_save, sender=Message)
def create_chat_notification(sender, instance, created, **kwargs):
    if created:
        from services.notification_service import NotificationService

        participants = list(instance.conversation.participants.exclude(id=instance.sender.id))
        if not participants:
            return
        message_preview = (
            instance.content[:50] + "..."
            if instance.content and len(instance.content) > 50
            else instance.content
        )
        if not message_preview:
            message_preview = f"Sent a {instance.message_type}"

        entries = [
            {
                'user': participant,
                'notification_type': 'chat_message',
                'title': f"New message from {instance.sender.username}",
                'message': message_preview,
                'content_object': instance,
                'data': {
                    'kind': 'chat_message',
                    'conversation_id': instance.conversation_id,
                },
                'dedupe_key': f'chat_msg_{instance.id}_u{participant.id}',
            }
            for participant in participants
        ]
        NotificationService.notify_users_bulk(entries)