import React, { useState, useEffect } from 'react';
import './App.css';
import PDFParser from './PDFParser';

function App() {
  const [completedDays, setCompletedDays] = useState(new Set());
  const [currentStreak, setCurrentStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [pdfAttachments, setPdfAttachments] = useState({}); // { dateString: { text, fileName } }
  const [viewingPdfDate, setViewingPdfDate] = useState(null);

  // Load data from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('bibleReadingCompletedDays');
    if (saved) {
      const parsed = JSON.parse(saved);
      setCompletedDays(new Set(parsed));
      calculateStreaks(new Set(parsed));
    }

    const savedPdfs = localStorage.getItem('bibleReadingPdfAttachments');
    if (savedPdfs) {
      setPdfAttachments(JSON.parse(savedPdfs));
    }
  }, []);

  // Save to localStorage whenever completedDays changes
  useEffect(() => {
    if (completedDays.size > 0 || localStorage.getItem('bibleReadingCompletedDays')) {
      localStorage.setItem('bibleReadingCompletedDays', JSON.stringify([...completedDays]));
      calculateStreaks(completedDays);
    }
  }, [completedDays]);

  // Save PDF attachments to localStorage
  useEffect(() => {
    if (Object.keys(pdfAttachments).length > 0 || localStorage.getItem('bibleReadingPdfAttachments')) {
      localStorage.setItem('bibleReadingPdfAttachments', JSON.stringify(pdfAttachments));
    }
  }, [pdfAttachments]);

  // Handle viewing PDF for a day
  const handleViewPdf = (dateString, e) => {
    e.stopPropagation();
    if (pdfAttachments[dateString]) {
      setViewingPdfDate(dateString);
    }
  };

  // Calculate streaks
  const calculateStreaks = (days) => {
    const dates = Array.from(days)
      .map(dayStr => new Date(dayStr))
      .sort((a, b) => a - b);

    if (dates.length === 0) {
      setCurrentStreak(0);
      setLongestStreak(0);
      return;
    }

    let current = 0;
    let longest = 0;
    let tempStreak = 1;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Calculate current streak (from today backwards)
    let checkDate = new Date(today);
    while (dates.some(d => d.getTime() === checkDate.getTime())) {
      current++;
      checkDate.setDate(checkDate.getDate() - 1);
    }

    // Calculate longest streak
    for (let i = 1; i < dates.length; i++) {
      const prevDate = new Date(dates[i - 1]);
      const currDate = new Date(dates[i]);
      prevDate.setDate(prevDate.getDate() + 1);
      prevDate.setHours(0, 0, 0, 0);
      currDate.setHours(0, 0, 0, 0);

      if (prevDate.getTime() === currDate.getTime()) {
        tempStreak++;
      } else {
        longest = Math.max(longest, tempStreak);
        tempStreak = 1;
      }
    }
    longest = Math.max(longest, tempStreak);

    setCurrentStreak(current);
    setLongestStreak(longest);
  };

  // Toggle day completion
  const toggleDay = (dateString, e) => {
    // If day has PDF, show it on right click or special click
    if (pdfAttachments[dateString] && e.ctrlKey) {
      handleViewPdf(dateString, e);
      return;
    }

    setCompletedDays(prev => {
      const newSet = new Set(prev);
      if (newSet.has(dateString)) {
        newSet.delete(dateString);
      } else {
        newSet.add(dateString);
      }
      return newSet;
    });
  };

  // Format date string (YYYY-MM-DD)
  const formatDateString = (date) => {
    return date.toISOString().split('T')[0];
  };

  // Get days in month
  const getDaysInMonth = (year, month) => {
    return new Date(year, month + 1, 0).getDate();
  };

  // Generate all dates for 2026 and map day numbers (1-365) to dates
  const generateDateMap = (year) => {
    const dateMap = {}; // { dayNumber: dateString }
    let dayNumber = 1;
    for (let month = 0; month < 12; month++) {
      const daysInMonth = getDaysInMonth(year, month);
      for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        dateMap[dayNumber] = formatDateString(date);
        dayNumber++;
      }
    }
    return dateMap;
  };

  // Parse PDF text to extract day-specific readings
  const parseDayReadings = (text) => {
    const readings = {}; // { dayNumber: readingText }
    
    // Split text into lines for processing
    const lines = text.split(/\r?\n/);
    
    // Process line by line to find day entries
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Try to match "Day X:" or "Day X" or just "X:" patterns
      const dayMatch = line.match(/^(?:Day\s+)?(\d{1,3})\s*[:–\-]\s*(.+)$/i);
      
      if (dayMatch) {
        const dayNumber = parseInt(dayMatch[1], 10);
        let reading = dayMatch[2].trim();
        
        // If the reading continues on the next line(s), grab those too
        // (until we hit another day entry or empty line)
        if (reading && dayNumber >= 1 && dayNumber <= 366) {
          // Check if we need to combine with next lines
          for (let j = i + 1; j < lines.length; j++) {
            const nextLine = lines[j].trim();
            // Stop if we hit another day entry
            if (/^(?:Day\s+)?\d{1,3}\s*[:–\-]/.test(nextLine)) {
              break;
            }
            // Stop if we hit an empty line (optional - might want to continue)
            if (nextLine === '') {
              // Only stop if the next non-empty line is also a day entry
              let foundDayAhead = false;
              for (let k = j + 1; k < lines.length; k++) {
                if (lines[k].trim() && /^(?:Day\s+)?\d{1,3}\s*[:–\-]/.test(lines[k].trim())) {
                  foundDayAhead = true;
                  break;
                }
                if (lines[k].trim()) break; // Found non-day content
              }
              if (foundDayAhead) break;
            }
            // Add the line to the reading
            if (nextLine) {
              reading += ' ' + nextLine;
            }
          }
          
          readings[dayNumber] = reading.trim();
        }
      }
    }

    return readings;
  };

  // Handle PDF attachment - parse and attach day-specific readings
  const handleAttachPdfToAllDays = (pdfData) => {
    const dateMap = generateDateMap(2026);
    const dayReadings = parseDayReadings(pdfData.text);
    const newAttachments = { ...pdfAttachments };

    // Attach each day's reading to its corresponding calendar date
    Object.keys(dayReadings).forEach(dayNumber => {
      const dateString = dateMap[parseInt(dayNumber)];
      if (dateString) {
        newAttachments[dateString] = {
          text: dayReadings[dayNumber],
          fileName: pdfData.fileName,
          dayNumber: parseInt(dayNumber)
        };
      }
    });

    setPdfAttachments(newAttachments);
  };

  // Get first day of month (0 = Sunday, 1 = Monday, etc.)
  const getFirstDayOfMonth = (year, month) => {
    return new Date(year, month, 1).getDay();
  };

  // Render a single month
  const renderMonth = (year, monthIndex) => {
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    const daysInMonth = getDaysInMonth(year, monthIndex);
    const firstDay = getFirstDayOfMonth(year, monthIndex);
    const days = [];

    // Empty cells for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
    }

    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, monthIndex, day);
      const dateString = formatDateString(date);
      const isCompleted = completedDays.has(dateString);
      const isToday = dateString === formatDateString(new Date());
      const hasPdf = pdfAttachments[dateString];
      
      days.push(
        <div
          key={dateString}
          className={`calendar-day ${isCompleted ? 'completed' : ''} ${isToday ? 'today' : ''} ${hasPdf ? 'has-pdf' : ''}`}
          onClick={(e) => toggleDay(dateString, e)}
          onContextMenu={(e) => {
            if (hasPdf) {
              e.preventDefault();
              handleViewPdf(dateString, e);
            }
          }}
          title={hasPdf ? `${dateString} - Right-click to view PDF` : dateString}
        >
          {day}
          {hasPdf && <span className="pdf-indicator">📄</span>}
        </div>
      );
    }

    return (
      <div key={monthIndex} className="month-container">
        <h2 className="month-title">{monthNames[monthIndex]} {year}</h2>
        <div className="calendar-grid">
          {dayNames.map(day => (
            <div key={day} className="calendar-day-name">{day}</div>
          ))}
          {days}
        </div>
      </div>
    );
  };

  // Render all months of 2026
  const renderYear = () => {
    const months = [];
    for (let month = 0; month < 12; month++) {
      months.push(renderMonth(2026, month));
    }
    return months;
  };

  return (
    <div className="App">
      <header className="app-header">
        <h1>Bible Reading Tracker 2026</h1>
        <div className="streak-container">
          <div className="streak-item">
            <span className="streak-label">Current Streak:</span>
            <span className="streak-value">{currentStreak} days</span>
          </div>
          <div className="streak-item">
            <span className="streak-label">Longest Streak:</span>
            <span className="streak-value">{longestStreak} days</span>
          </div>
        </div>
      </header>
      <main className="calendar-container">
        {renderYear()}
      </main>
      <section className="pdf-parser-section">
        <PDFParser 
          onPdfReady={(pdfData) => {
            handleAttachPdfToAllDays(pdfData);
          }}
        />
      </section>

      {/* PDF View Modal */}
      {viewingPdfDate && pdfAttachments[viewingPdfDate] && (
        <div className="pdf-view-modal">
          <div className="pdf-view-modal-content">
            <div className="pdf-view-header">
              <h3>{pdfAttachments[viewingPdfDate].fileName}</h3>
              <p className="pdf-view-date">{viewingPdfDate}</p>
              <button
                onClick={() => setViewingPdfDate(null)}
                className="pdf-close-button"
              >
                ×
              </button>
            </div>
            <div className="pdf-view-text">
              {pdfAttachments[viewingPdfDate].text}
            </div>
            <div className="pdf-view-actions">
              <button
                onClick={() => {
                  const text = pdfAttachments[viewingPdfDate].text;
                  navigator.clipboard.writeText(text);
                  alert('Text copied to clipboard!');
                }}
                className="pdf-copy-button"
              >
                Copy Text
              </button>
              <button
                onClick={() => {
                  const newAttachments = { ...pdfAttachments };
                  delete newAttachments[viewingPdfDate];
                  setPdfAttachments(newAttachments);
                  setViewingPdfDate(null);
                }}
                className="pdf-delete-button"
              >
                Remove from Day
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="app-footer">
        <p>Click on a day to mark your Bible reading as complete. Right-click days with PDFs to view them.</p>
      </footer>
    </div>
  );
}

export default App;
