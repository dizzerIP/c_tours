import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="ct-page">
      <div className="ct-nf-simple">
        <p className="ct-nf-simple-code">404</p>

        <h1>Страница не найдена</h1>

        <p>Такой страницы нет или она была перемещена.</p>

        <Link className="ct-btn" to="/">
          На главную
        </Link>
      </div>
    </div>
  );
}