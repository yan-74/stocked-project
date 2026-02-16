import IrtVisualizer from '../Visualizers/Irt-Visualizer';
import BuySellForm from '../Trading-Hub/BuySell';

function Sandbox() {
  return (
    <>
      <h1>Sandbox</h1>
      <div className="card">
        <p>The sandbox trading environment is coming soon.</p>
        <IrtVisualizer symbol={'AAPL'}/>
        <BuySellForm symbol={'AAPL'}/>
      </div>
    </>
  );
}

export default Sandbox;
