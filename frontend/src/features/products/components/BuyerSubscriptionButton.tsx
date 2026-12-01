import { useState } from 'react';
import { Button, Icon } from '@/components/ui';
import { cropService } from '../services/cropService';
import { toast } from 'sonner';

interface Props {
  productSlug: string;
}

export default function BuyerSubscriptionButton({ productSlug }: Props) {
  const [isLoading, setIsLoading] = useState(false);

  const handleSubscribe = async () => {
    try {
      setIsLoading(true);
      await cropService.subscribeInterest(productSlug);
      toast.success('You will be notified when this crop is ready!');
    } catch (error: unknown) {
      const err = error as { response?: { data?: { non_field_errors?: string[] } } };
      if (err.response?.data?.non_field_errors) {
        toast.error(err.response.data.non_field_errors[0] || 'Already subscribed');
      } else {
        toast.error('Failed to subscribe. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="tonal"
      size="lg"
      fullWidth
      isLoading={isLoading}
      onClick={handleSubscribe}
      leftIcon={!isLoading ? <Icon name="notifications" size="sm" /> : undefined}
    >
      {isLoading ? 'Subscribing...' : 'Notify Me When Ready'}
    </Button>
  );
}
