import { NavLink } from 'react-router-dom';
import { useStockData } from '../context/useStockData';

export default function CtaBanner() {
  const { selectedStock } = useStockData();

  return (
    <div className="cta-banner" role="complementary" aria-label="Sign up call to action">
      <p className="cta-banner-heading">
        Want to practice trading {selectedStock} risk-free?
      </p>
      <p className="cta-banner-subtitle">
        Sign up to access our sandbox with historical data
      </p>
      <NavLink to="/register" className="cta-banner-button">
        Get Started Free →
      </NavLink>
    </div>
  );
}
