import ErrorState from '../components/ui/ErrorState';

export default function NotFoundPage() {
  return (
    <div className="container mx-auto py-12">
      <ErrorState type="404" />
    </div>
  );
}

