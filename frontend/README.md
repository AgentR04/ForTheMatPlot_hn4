# CIRCULENS Frontend

React + Vite + Tailwind CSS frontend for the CIRCULENS traceability system

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure API endpoint in `.env`:
```
VITE_API_BASE_URL=http://localhost:8000
```

3. Run development server:
```bash
npm run dev
```

4. Access at: http://localhost:5173

## Pages

- **Home** (`/`) - Overview and navigation
- **Collection** (`/collection`) - Create new collection batches
- **Segregation** (`/segregation`) - Split batches by material type
- **Recycling** (`/recycling`) - Complete recycling process
- **Trace** (`/trace`) - Scan any QR to view journey
- **Passport** (`/passport/:batchId`) - Public material passport

## Components

- **Scanner** - QR code scanner with camera and manual input
- **QRCard** - Display QR code with download/copy options
- **BatchTimeline** - Visual journey timeline
- **AnomalyBadge** - Anomaly indicator
- **MaterialPassport** - Public-facing passport view

## Build for Production

```bash
npm run build
```

Output will be in `dist/` directory.
