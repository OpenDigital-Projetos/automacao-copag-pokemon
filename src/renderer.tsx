import { jsxRenderer } from 'hono/jsx-renderer'

export const renderer = jsxRenderer(({ children }) => {
  return (
    <html>
      <head>
        <link
          href={import.meta.env.PROD ? `/assets/style.css` : `/src/style.css`}
          rel="stylesheet"
        />
        <style>{`
          .product-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
            gap: 1.5rem;
            margin: 1.5rem 0;
          }
          
          .product-card {
            border: 1px solid #e0e0e0;
            border-radius: 8px;
            padding: 1rem;
            background-color: #f9f9f9;
            transition: transform 0.2s, box-shadow 0.2s;
          }
          
          .product-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 10px 20px rgba(0,0,0,0.1);
          }
          
          .product-card h3 {
            margin-top: 0;
            margin-bottom: 0.5rem;
            font-size: 1.1rem;
          }
          
          .product-status {
            margin-bottom: 0.75rem;
          }
          
          .badge {
            display: inline-block;
            padding: 0.25rem 0.5rem;
            border-radius: 4px;
            font-size: 0.85rem;
            font-weight: bold;
          }
          
          .badge.available {
            background-color: #e6f7e6;
            color: #2e7d32;
          }
          
          .badge.unavailable {
            background-color: #ffebee;
            color: #c62828;
          }
          
          .product-price {
            font-weight: bold;
            font-size: 1.2rem;
            margin: 0.5rem 0;
          }
          
          .price-change {
            font-size: 0.9rem;
            margin: 0.25rem 0 0.75rem;
          }
          
          .action-buttons {
            margin-top: 2rem;
            display: flex;
            gap: 1rem;
          }
          
          .status-summary {
            background-color: #f5f5f5;
            border-radius: 8px;
            padding: 1rem;
            margin: 1rem 0;
          }
          
          .status-summary p {
            margin: 0.5rem 0;
          }
          
          .debug-info {
            background-color: #f0f8ff;
            border: 1px solid #add8e6;
            border-radius: 8px;
            padding: 1rem;
            margin: 1rem 0;
            overflow: auto;
          }
          
          .debug-info pre {
            font-family: monospace;
            font-size: 0.9rem;
            white-space: pre-wrap;
          }
          
          .error-message {
            background-color: #ffebee;
            border: 1px solid #ef9a9a;
            border-radius: 8px;
            padding: 1rem;
            margin: 1rem 0;
            color: #c62828;
          }
          
          .error-message h3 {
            margin-top: 0;
            margin-bottom: 0.5rem;
            color: #b71c1c;
          }
          
          .error-message p {
            margin: 0.25rem 0;
          }
          
          .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 1rem;
          }
          
          .button {
            display: inline-block;
            padding: 0.5rem 1rem;
            background-color: #f0f0f0;
            color: #333;
            text-decoration: none;
            border-radius: 4px;
            font-weight: 500;
            border: 1px solid #ddd;
          }
          
          .button:hover {
            background-color: #e0e0e0;
          }
          
          .button-primary {
            background-color: #007bff;
            color: white;
            border-color: #0069d9;
          }
          
          .button-primary:hover {
            background-color: #0069d9;
          }
        `}</style>
      </head>
      <body>{children}</body>
    </html>
  )
})
