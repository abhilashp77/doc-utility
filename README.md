# doc-utility

Build a full-stack web application using React (frontend) and Spring Boot (backend) with the following features:

### 🧩 Core Features

1. File Compression

- Allow users to upload any type of document (PDF, Word, images, etc.)
- Compress files efficiently while preserving quality
- Show original size vs compressed size
- Allow download of compressed files

1. File Conversion

- Support conversions between:
  - PDF ↔ Word
  - JPEG/PNG ↔ other image formats
  - Images → PDF
  - Word → PDF
- Provide a simple UI to select input format and desired output format
- Ensure high fidelity conversion

1. File Editing

- PDF editing (merge, split, rotate, add text, annotate)
- Word document editing (basic text editing, formatting)
- Image editing (resize, crop, rotate, filters)

---

### 🖥️ Frontend (React)

- Use React with modern hooks
- Use a clean UI framework (e.g., Material UI or Tailwind CSS)
- Implement drag-and-drop file upload
- Show upload progress and status
- Provide preview functionality for files (PDF/image preview)
- Responsive design for mobile and desktop

---

### ⚙️ Backend (Spring Boot)

- REST API for file upload, processing, and download
- Handle large file uploads securely
- Use appropriate libraries:
  - PDF: Apache PDFBox / iText
  - Word: Apache POI
  - Image processing: Thumbnailator / OpenCV
- Implement file storage (local or cloud like AWS S3)
- Ensure proper error handling and validation

---

### 🔐 Additional Requirements

- User authentication (JWT-based login/signup)
- File size limits and validation
- Secure file handling (prevent malicious uploads)
- Logging and monitoring

---

### 🧪 Nice-to-Have Features

- Batch processing (multiple files at once)
- Drag-and-drop multi-file queue
- History of processed files
- Cloud storage integration (Google Drive / Dropbox)
- Dark mode UI

---

### 📦 Deliverables

- Fully structured frontend and backend code
- API documentation (Swagger)
- Setup instructions
- Sample test cases

---

### 🚀 Getting Started Locally

Follow these steps to run the Doc Utility application locally.

#### Prerequisites
- Docker and Docker Compose (for PostgreSQL)
- Java 21 & Maven
- Node.js (v18+)

#### 1. Start the Database
From the root directory, start the PostgreSQL container:
```bash
docker-compose up -d
```

#### 2. Start the Backend
Open a new terminal window, navigate to the `backend` directory, and run the Spring Boot app:
```bash
cd backend
mvn spring-boot:run
```
*(The backend runs on `http://localhost:8080`)*

#### 3. Start the Frontend
Open another terminal window, navigate to the `frontend` directory, and start Vite:
```bash
cd frontend
npm install # if not already installed
npm run dev
```
*(The frontend runs on `http://localhost:5173`)*

#### Stopping the Application
To shut down the app safely:
1. Hit `Ctrl+C` in the frontend and backend terminal windows.
2. Stop the local database by running:
```bash
docker-compose down
```

---

### 🧠 Architecture Notes

- Frontend communicates with backend via REST APIs
- Backend handles all heavy processing
- Use asynchronous processing for large files
- Maintain clean separation of concerns (Controller, Service, Repository layers)
