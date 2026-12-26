import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { CartProvider } from './context/CartContext';
import { RestaurantStatusProvider } from './context/RestaurantStatusContext';
import { DeliveryProvider } from './context/DeliveryContext';
import { AuthProvider } from './context/AuthContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <RestaurantStatusProvider>
            <DeliveryProvider>
              <App />
            </DeliveryProvider>
          </RestaurantStatusProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
