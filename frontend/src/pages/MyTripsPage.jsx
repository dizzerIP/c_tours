import MyTrips from '../components/MyTrips';
import { useAuth } from '../store/useAuth';

export default function MyTripsPage() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return (
      <div className="ct-page">
        <div className="ct-empty">
          Войдите в аккаунт, чтобы увидеть свои заявки.
        </div>
      </div>
    );
  }

  return (
    <div className="ct-page">
      <MyTrips />
    </div>
  );
}