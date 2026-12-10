import { Shapes } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, EmptyState } from '../components/ui';

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <EmptyState
      className="pt-24"
      icon={<Shapes className="size-6" />}
      title="We couldn't find that"
      description="It may have been removed, or the link isn't quite right."
      action={<Button onClick={() => navigate('/')}>Back to home</Button>}
    />
  );
}
