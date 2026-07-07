import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider } from 'antd';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ConfigProvider
      componentSize="middle"
      theme={{
        token: {
          fontFamily: 'Montserrat, sans-serif',
          colorPrimary: '#059669',
          controlHeight: 36,
          controlItemBgActive: '#ecfdf5',
          controlItemBgActiveHover: '#d1fae5',
          controlItemBgHover: '#f9fafb',
        },
        components: {
          Checkbox: {
            colorPrimary: '#059669',
            colorPrimaryHover: '#047857',
          },
          Table: {
            rowSelectedBg: '#ecfdf5',
            rowSelectedHoverBg: '#d1fae5',
          },
          Select: {
            optionSelectedBg: '#ecfdf5',
            optionSelectedColor: '#047857',
          },
          Button: {
            primaryShadow: 'none',
            defaultShadow: 'none',
            dangerShadow: 'none',
            boxShadow: 'none',
            controlOutline: 'none',
          }
        }
      }}
    >
      <App />
    </ConfigProvider>
  </React.StrictMode>
);
