import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import CollectionPage from './pages/CollectionPage';
import SegregationPage from './pages/SegregationPage';
import RecyclingPage from './pages/RecyclingPage';
import ProductPage from './pages/ProductPage';
import TracePage from './pages/TracePage';
import PassportPage from './pages/PassportPage';
import './App.css';

function App() {
  return (
    <Router>
      <div className="min-h-screen">
        <nav>
          <div className="nav-content">
            <Link to="/" className="logo">CIRCULENS</Link>
            <div className="nav-links">
              <Link to="/collection">Collection</Link>
              <Link to="/segregation">Segregation</Link>
              <Link to="/recycling">Recycling</Link>
              <Link to="/product">Product</Link>
              <Link to="/trace">Trace</Link>
            </div>
          </div>
        </nav>

        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/collection" element={<CollectionPage />} />
          <Route path="/segregation" element={<SegregationPage />} />
          <Route path="/recycling" element={<RecyclingPage />} />
          <Route path="/product" element={<ProductPage />} />
          <Route path="/trace" element={<TracePage />} />
          <Route path="/passport/:batchId" element={<PassportPage />} />
        </Routes>
      </div>
    </Router>
  );
}

function HomePage() {
  return (
    <div className="container p-6">
      <div className="text-center mb-12">
        <h1 className="text-5xl font-bold text-gray-900 mb-4">CIRCULENS</h1>
        <p className="text-xl text-gray-600">End-to-end traceability for recycled materials</p>
      </div>

      <div className="grid grid-cols-1 grid-cols-2 grid-cols-4">
        <Link to="/collection" className="card">
          <div className="card-icon icon-teal">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <h3>Collection</h3>
          <p>Create new collection batches and generate QR codes</p>
        </Link>

        <Link to="/segregation" className="card">
          <div className="card-icon icon-purple">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
          </div>
          <h3>Segregation</h3>
          <p>Split batches by material type and assign to facilities</p>
        </Link>

        <Link to="/recycling" className="card">
          <div className="card-icon icon-blue">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </div>
          <h3>Recycling</h3>
          <p>Complete recycling process and mark batches as QC passed</p>
        </Link>

        <Link to="/product" className="card">
          <div className="card-icon icon-orange">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <h3>Product</h3>
          <p>Create products from recycled materials and generate QR-D</p>
        </Link>

        <Link to="/trace" className="card">
          <div className="card-icon icon-green">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <h3>Trace</h3>
          <p>Scan any QR code to view complete material journey</p>
        </Link>
      </div>

      <div className="card mt-12 p-8">
        <h2 className="text-2xl font-bold mb-4">How It Works</h2>
        <div className="steps">
          <div className="step">
            <div className="step-number step-1">1</div>
            <div className="step-content">
              <h4>Collection</h4>
              <p>Vendors hand over waste at collection points. QR-A is generated and travels with the batch.</p>
            </div>
          </div>

          <div className="step">
            <div className="step-number step-2">2</div>
            <div className="step-content">
              <h4>Segregation</h4>
              <p>Mixed batches are split by material type. Each material gets its own QR-B/C and facility assignment.</p>
            </div>
          </div>

          <div className="step">
            <div className="step-number step-3">3</div>
            <div className="step-content">
              <h4>Recycling</h4>
              <p>Material-specific batches are processed at dedicated recycling facilities.</p>
            </div>
          </div>

          <div className="step">
            <div className="step-number step-4">4</div>
            <div className="step-content">
              <h4>Product Creation</h4>
              <p>Recycled materials are combined into products. QR-D is generated for tracking to buyer.</p>
            </div>
          </div>

          <div className="step">
            <div className="step-number step-1">5</div>
            <div className="step-content">
              <h4>Traceability</h4>
              <p>Every QR code links to a complete Material Passport showing the full journey from vendor to product.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
