import { Provider } from 'react-redux';
import { store } from './redux/store';
import './App.css';

function App() {
  return (
    <Provider store={store}>
      <div className="App">
        <h1 className="text-3xl font-bold underline">
          Hello world!
        </h1>
      </div>
    </Provider>
  );
}

export default App;
