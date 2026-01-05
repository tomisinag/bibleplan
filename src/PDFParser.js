import React, { useState, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

// Set the worker source for pdf.js
// Using local worker file from public folder (recommended for Create React App)
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

function PDFParser({ onPdfReady }) {
  const [extractedText, setExtractedText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fileName, setFileName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const processPDF = async (file) => {
    if (!file) {
      return;
    }

    if (file.type !== 'application/pdf') {
      setError('Please upload a PDF file');
      return;
    }

    setLoading(true);
    setError(null);
    setFileName(file.name);
    setExtractedText('');

    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;

      let fullText = '';

      // Extract text from all pages
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        
        // Combine text items from the page
        const pageText = textContent.items
          .map(item => item.str)
          .join(' ');
        
        fullText += pageText + '\n\n';
      }

      const trimmedText = fullText.trim();
      setExtractedText(trimmedText);

      // Notify parent component that PDF is ready for attachment
      if (onPdfReady) {
        onPdfReady({
          text: trimmedText,
          fileName: file.name
        });
      }
    } catch (err) {
      setError(`Error extracting text: ${err.message}`);
      console.error('PDF parsing error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = async (event) => {
    const file = event.target.files[0];
    await processPDF(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    if (file) {
      await processPDF(file);
    }
  };

  const handleButtonClick = (e) => {
    if (e) {
      e.stopPropagation();
    }
    fileInputRef.current?.click();
  };

  const handleClear = () => {
    setExtractedText('');
    setFileName('');
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="pdf-parser-container">
      <div className="pdf-parser-header">
        <h2>PDF Text Extractor</h2>
        <p>Upload a PDF file to extract its text content</p>
      </div>

      <div className="pdf-upload-section">
        <div
          className={`pdf-drop-zone ${isDragging ? 'dragging' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleButtonClick}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="pdf-upload-input"
            disabled={loading}
          />
          <div className="pdf-drop-content">
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pdf-upload-icon"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
            <p className="pdf-drop-text">
              {isDragging ? 'Drop PDF here' : 'Drag & drop a PDF file here, or'}
            </p>
            <button
              type="button"
              onClick={handleButtonClick}
              className="pdf-upload-button"
              disabled={loading}
            >
              {loading ? 'Processing...' : 'Choose PDF File'}
            </button>
            <p className="pdf-drop-hint">PDF files only</p>
          </div>
        </div>
        {fileName && !loading && (
          <div className="pdf-file-name">
            Selected: {fileName}
            <button onClick={handleClear} className="pdf-clear-button">Clear</button>
          </div>
        )}
      </div>

      {error && (
        <div className="pdf-error">
          {error}
        </div>
      )}

      {loading && (
        <div className="pdf-loading">
          Extracting text from PDF...
        </div>
      )}

      {extractedText && (
        <div className="pdf-text-output">
          <div className="pdf-text-header">
            <h3>Extracted Text</h3>
            <button 
              onClick={() => {
                navigator.clipboard.writeText(extractedText);
                alert('Text copied to clipboard!');
              }}
              className="pdf-copy-button"
            >
              Copy Text
            </button>
          </div>
          <div className="pdf-text-content">
            {extractedText}
          </div>
        </div>
      )}
    </div>
  );
}

export default PDFParser;

