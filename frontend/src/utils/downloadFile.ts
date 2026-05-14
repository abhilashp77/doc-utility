import axios from 'axios';

export const triggerDownload = async (taskId: string, fallbackFilename: string) => {
  try {
    const response = await axios.get(`http://localhost:8080/api/upload/${taskId}/download`, {
      responseType: 'blob', // Important for handling binary data
    });

    // Try to get filename from Content-Disposition header
    const disposition = response.headers['content-disposition'];
    let filename = `processed_${fallbackFilename}`;

    if (disposition && disposition.indexOf('attachment') !== -1) {
      const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
      const matches = filenameRegex.exec(disposition);
      if (matches != null && matches[1]) { 
         filename = matches[1].replace(/['"]/g, '');
      }
    }

    // Create a Blob Url
    const url = window.URL.createObjectURL(new Blob([response.data], { type: response.headers['content-type'] }));
    const link = document.createElement('a');
    link.href = url;
    
    // Fallback if regex failed to extract
    if (!filename || filename.trim() === '') {
        filename = `processed_${fallbackFilename}`;
    }
    console.log("Triggering download with filename:", filename);
    
    link.setAttribute('download', filename); // Force the browser to use this filename and extension
    document.body.appendChild(link);
    link.click();
    
    // Clean up with timeout to prevent Safari/Firefox from cancelling the download stream
    setTimeout(() => {
        if (link.parentNode) link.parentNode.removeChild(link);
        window.URL.revokeObjectURL(url);
    }, 1000);
  } catch (error) {
    console.error('Download failed', error);
    alert('Failed to download file. Please try again.');
  }
};
