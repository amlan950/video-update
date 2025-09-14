import React, { useState, useRef, useEffect, useCallback } from 'react';

// --- SVG Icons ---
// Using inline SVGs to keep everything in one file and avoid external dependencies.
const CameraIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" />
  </svg>
);

const UploadCloudIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M12 12v9"/><path d="m16 16-4-4-4 4"/>
  </svg>
);

const VideoIcon = ({ className, color = 'currentColor' }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="m22 8-6 4 6 4V8Z" /><rect width="14" height="12" x="2" y="6" rx="2" ry="2" />
    </svg>
);

const Trash2Icon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>
  </svg>
);

const RefreshCwIcon = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/>
    </svg>
);


// --- Main Application Component ---
export default function App() {
    // --- State Management ---
    const [membershipTier, setMembershipTier] = useState('Pro'); // 'Basic', 'Pro', 'Premium'
    const [videoUrl, setVideoUrl] = useState(null);
    const [videoBlob, setVideoBlob] = useState(null);
    const [view, setView] = useState('start'); // 'start', 'recording', 'uploading', 'preview'
    const [isRecording, setIsRecording] = useState(false);
    const [countdown, setCountdown] = useState(0);
    const [recordingTime, setRecordingTime] = useState(45);
    const [publishingState, setPublishingState] = useState('Dont Publish');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [feedbackMessage, setFeedbackMessage] = useState({ type: '', text: '' });

    // --- Refs ---
    const videoRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const chunksRef = useRef([]);
    const countdownTimerRef = useRef(null);
    const recordingTimerRef = useRef(null);

    // --- Constants ---
    const MAX_RECORDING_TIME = 45;
    const MAX_FILE_SIZE_MB = 50;
    const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

    // --- Utility Functions ---
    const blobToDataURL = (blob, callback) => {
        const reader = new FileReader();
        reader.onload = function(e) { callback(e.target.result); };
        reader.readAsDataURL(blob);
    };

    const dataURLtoBlob = (dataurl) => {
        const arr = dataurl.split(','), mime = arr[0].match(/:(.*?);/)[1],
            bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while(n--){
            u8arr[n] = bstr.charCodeAt(n);
        }
        return new Blob([u8arr], {type:mime});
    }

    // --- Effects ---
    useEffect(() => {
        try {
            const savedData = localStorage.getItem('candidateVideo');
            if (savedData) {
                const { videoDataUrl, publishingState: savedPublishingState } = JSON.parse(savedData);
                const blob = dataURLtoBlob(videoDataUrl);
                setVideoBlob(blob);
                setVideoUrl(URL.createObjectURL(blob));
                setPublishingState(savedPublishingState);
                setView('preview');
            }
        } catch (error) {
            console.error("Failed to load video from local storage:", error);
            localStorage.removeItem('candidateVideo');
        }
    }, []);

    useEffect(() => {
        return () => {
            clearInterval(countdownTimerRef.current);
            clearInterval(recordingTimerRef.current);
            if (videoRef.current && videoRef.current.srcObject) {
                videoRef.current.srcObject.getTracks().forEach(track => track.stop());
            }
        };
    }, []);

    // --- Core Logic Functions ---
    const cleanupStream = () => {
        if (videoRef.current && videoRef.current.srcObject) {
            videoRef.current.srcObject.getTracks().forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }
    };

    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.muted = true;
            }
            return stream;
        } catch (err) {
            console.error("Error accessing camera:", err);
            setFeedbackMessage({ type: 'error', text: 'Could not access camera. Please check permissions.' });
            setView('start');
            return null;
        }
    };
    
    const handleStartRecording = async () => {
        resetStateForRecording();
        setView('recording');
        const stream = await startCamera();
        if (stream) {
            setCountdown(3);
            countdownTimerRef.current = setInterval(() => {
                setCountdown(prev => {
                    if (prev <= 1) {
                        clearInterval(countdownTimerRef.current);
                        startActualRecording(stream);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
    };

    const startActualRecording = (stream) => {
        setIsRecording(true);
        setRecordingTime(MAX_RECORDING_TIME);
        
        mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: 'video/webm' });
        chunksRef.current = [];
        
        mediaRecorderRef.current.ondataavailable = (event) => {
            if (event.data.size > 0) {
                chunksRef.current.push(event.data);
            }
        };
        
        mediaRecorderRef.current.onstop = () => {
            const blob = new Blob(chunksRef.current, { type: 'video/webm' });
            setVideoBlob(blob);
            setVideoUrl(URL.createObjectURL(blob));
            cleanupStream();
            setView('preview');
        };
        
        mediaRecorderRef.current.start();
        
        recordingTimerRef.current = setInterval(() => {
            setRecordingTime(prev => {
                if (prev <= 1) {
                    handleStopRecording();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    };

    const handleStopRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
        }
        clearInterval(recordingTimerRef.current);
        setIsRecording(false);
    };

    const handleFileUpload = (event) => {
        const file = event.target.files[0];
        if (!file) return;

        if (file.size > MAX_FILE_SIZE_BYTES) {
            setFeedbackMessage({ type: 'error', text: `File is too large. Max size is ${MAX_FILE_SIZE_MB} MB.` });
            return;
        }
        
        setFeedbackMessage({ type: '', text: '' });
        const blob = new Blob([file], { type: file.type });
        setVideoBlob(blob);
        setVideoUrl(URL.createObjectURL(blob));
        setView('preview');
    };

    const handleSave = () => {
        if (!videoBlob) {
            setFeedbackMessage({ type: 'error', text: 'No video to save.' });
            return;
        }
        blobToDataURL(videoBlob, (dataUrl) => {
            try {
                const dataToSave = JSON.stringify({ videoDataUrl: dataUrl, publishingState });
                localStorage.setItem('candidateVideo', dataToSave);
                setFeedbackMessage({ type: 'success', text: 'Your video and settings have been saved!' });
            } catch (error) {
                console.error("Failed to save video:", error);
                setFeedbackMessage({ type: 'error', text: 'Could not save video. Storage may be full.' });
            }
        });
    };

    const handleDeleteVideo = () => {
        localStorage.removeItem('candidateVideo');
        if (videoUrl) {
           URL.revokeObjectURL(videoUrl);
        }
        resetStateForRecording();
        setFeedbackMessage({ type: 'success', text: 'Video deleted.' });
    };

    const resetStateForRecording = () => {
        setVideoUrl(null);
        setVideoBlob(null);
        setView('start');
        setIsRecording(false);
        setCountdown(0);
        setRecordingTime(MAX_RECORDING_TIME);
        setFeedbackMessage({ type: '', text: '' });
        if(videoUrl) URL.revokeObjectURL(videoUrl);
        cleanupStream();
    };
    
    const AppStyles = `
        .video-tool-container {
            background-color: #111827;
            color: #ffffff;
            min-height: 100vh;
            font-family: sans-serif;
            padding: 1rem;
        }
        @media (min-width: 640px) {
            .video-tool-container {
                padding: 2rem;
            }
        }
        .content-wrapper {
            max-width: 48rem;
            margin: 0 auto;
        }
        .header {
            margin-bottom: 2rem;
            text-align: center;
        }
        .header h1 {
            font-size: 2.25rem;
            font-weight: 700;
        }
        .header p {
            color: #9ca3af;
            margin-top: 0.5rem;
        }
        .membership-simulator {
            margin-bottom: 1.5rem;
            padding: 0.75rem;
            background-color: #1f2937;
            border-radius: 0.5rem;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 1rem;
        }
        .membership-simulator span {
            font-weight: 600;
            font-size: 0.875rem;
        }
        .membership-simulator select {
            background-color: #374151;
            border: 1px solid #4b5563;
            border-radius: 0.375rem;
            padding: 0.25rem 0.5rem;
            font-size: 0.875rem;
            color: white;
        }
        .main-content {
            background-color: rgba(31, 41, 55, 0.5);
            padding: 1.5rem;
            border-radius: 0.75rem;
            box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
        }
        .actions-container, .preview-actions-container {
            display: flex;
            flex-direction: column;
            gap: 1rem;
        }
        @media (min-width: 640px) {
            .actions-container, .preview-actions-container {
                flex-direction: row;
            }
        }
        .btn {
            flex: 1;
            font-weight: 700;
            padding: 0.75rem 1rem;
            border-radius: 0.5rem;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;
            transition: transform 0.2s, background-color 0.2s;
            cursor: pointer;
            border: none;
            color: white;
        }
        .btn:hover {
            transform: scale(1.05);
        }
        .btn-primary { background-color: #2563eb; }
        .btn-primary:hover { background-color: #1d4ed8; }
        .btn-secondary { background-color: #4b5563; }
        .btn-secondary:hover { background-color: #374151; }
        .btn-danger { background-color: #dc2626; }
        .btn-danger:hover { background-color: #b91c1c; }
        .btn-success { background-color: #16a34a; }
        .btn-success:hover { background-color: #15803d; }
        .btn-icon { width: 1.5rem; height: 1.5rem; }
        .btn-icon-sm { width: 1.25rem; height: 1.25rem; }
        
        .video-area {
            position: relative;
            width: 100%;
            aspect-ratio: 16 / 9;
            background-color: black;
            border-radius: 0.5rem;
            overflow: hidden;
            box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
        }
        .video-element {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }
        .countdown-overlay {
            position: absolute;
            inset: 0;
            background-color: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .countdown-text {
            color: white;
            font-size: 6rem;
            font-weight: 700;
        }
        .recording-indicator {
            position: absolute;
            top: 1rem;
            right: 1rem;
            background-color: #dc2626;
            color: white;
            padding: 0.25rem 0.75rem;
            border-radius: 9999px;
            font-size: 0.875rem;
            font-weight: 600;
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }
        .recording-dot {
            width: 0.75rem;
            height: 0.75rem;
            background-color: white;
            border-radius: 50%;
            animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }
        @keyframes pulse { 50% { opacity: .5; } }
        
        .stop-button-container {
            position: absolute;
            bottom: 1rem;
            left: 50%;
            transform: translateX(-50%);
        }
        .stop-button {
            background-color: #dc2626;
            color: white;
            font-weight: 700;
            padding: 0.5rem 1.5rem;
            border-radius: 9999px;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
            border: none;
            cursor: pointer;
        }
        .stop-button:hover {
            background-color: #b91c1c;
        }
        
        .upload-view {
            border: 2px dashed #6b7280;
            border-radius: 0.5rem;
            padding: 2rem;
            text-align: center;
            background-color: #1f2937;
        }
        .upload-view .icon {
            width: 4rem;
            height: 4rem;
            margin: 0 auto 1rem;
            color: #6b7280;
        }
        .upload-view p {
            color: #d1d5db;
        }
        .upload-view .or-text {
            color: #9ca3af;
            margin: 1rem 0;
        }
        .upload-view input[type="file"] { display: none; }
        .upload-view label {
            cursor: pointer;
            background-color: #2563eb;
            color: white;
            font-weight: 700;
            padding: 0.5rem 1rem;
            border-radius: 0.5rem;
            display: inline-block;
        }
        .upload-view label:hover {
            background-color: #1d4ed8;
        }
        .upload-view .info-text {
            font-size: 0.75rem;
            color: #6b7280;
            margin-top: 1rem;
        }
        .upload-view .cancel-btn {
            margin-top: 1rem;
            font-size: 0.875rem;
            color: #9ca3af;
            background: none;
            border: none;
            cursor: pointer;
        }
        .upload-view .cancel-btn:hover { color: white; }
        
        .preview-actions-container {
            margin-top: 1rem;
        }
        
        .feedback-message {
            margin-top: 1rem;
            padding: 0.75rem;
            border-radius: 0.5rem;
            text-align: center;
            font-weight: 600;
        }
        .feedback-success { background-color: #dcfce7; color: #166534; }
        .feedback-error { background-color: #fee2e2; color: #991b1b; }
        
        .publishing-options {
            margin-top: 1.5rem;
            padding: 1.5rem;
            background-color: #1f2937;
            border-radius: 0.5rem;
        }
        .publishing-options h3 {
            font-size: 1.25rem;
            font-weight: 600;
            margin-bottom: 1rem;
        }
        .radio-group { display: flex; flex-direction: column; gap: 0.75rem; }
        .radio-option { display: flex; align-items: center; }
        .radio-option input {
            height: 1rem;
            width: 1rem;
        }
        .radio-option label {
            margin-left: 0.75rem;
            display: block;
            font-size: 0.875rem;
            font-weight: 500;
            color: #d1d5db;
        }
        
        .simulation-view {
            margin-top: 1.5rem;
            padding: 1.5rem;
            background-color: #1f2937;
            border-radius: 0.5rem;
        }
        .simulation-view h3 {
            font-size: 1.25rem;
            font-weight: 600;
            margin-bottom: 1rem;
        }
        .simulation-content {
            display: flex;
            align-items: center;
            gap: 1rem;
            padding: 1rem;
            background-color: #374151;
            border-radius: 0.5rem;
        }
        .simulation-icon {
            width: 2.5rem;
            height: 2.5rem;
            flex-shrink: 0;
        }
        .simulation-icon.green { color: #22c55e; }
        .simulation-icon.orange { color: #f97316; }
        .simulation-icon.gray { color: #6b7280; }
        .simulation-text h4 { font-weight: 600; }
        .simulation-text p { font-size: 0.875rem; color: #d1d5db; }
        
        .feature-locked {
            text-align: center;
            padding: 2rem;
            border: 2px dashed #4b5563;
            border-radius: 0.5rem;
            background-color: #1f2937;
        }
        .feature-locked h3 { font-size: 1.25rem; font-weight: 600; color: #9ca3af; }
        .feature-locked p { color: #6b7280; margin: 0.5rem 0 1rem; }
        
        .modal-overlay {
            position: fixed;
            inset: 0;
            background-color: rgba(0, 0, 0, 0.75);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 50;
            padding: 1rem;
        }
        .modal-content {
            background-color: #1f2937;
            border-radius: 0.5rem;
            padding: 2rem;
            max-width: 24rem;
            width: 100%;
            text-align: center;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
        }
        .modal-content h2 { font-size: 1.5rem; font-weight: 700; margin-bottom: 1rem; }
        .modal-content p { color: #9ca3af; margin-bottom: 1.5rem; }
    `;
    
    // --- Render Functions ---
    const renderStartView = () => (
        <div className="actions-container">
            <button onClick={() => { setView('recording'); handleStartRecording(); }} className="btn btn-primary">
                <CameraIcon className="btn-icon" /> Record Video
            </button>
            <button onClick={() => setView('uploading')} className="btn btn-secondary">
                <UploadCloudIcon className="btn-icon" /> Upload Video
            </button>
        </div>
    );
    
    const renderVideoArea = () => {
        const isLive = view === 'recording' && videoRef.current && videoRef.current.srcObject;
        return (
            <div className="video-area">
                <video
                    ref={videoRef}
                    className="video-element"
                    src={view === 'preview' ? videoUrl : ''}
                    autoPlay={isLive || view === 'preview'}
                    playsInline
                    loop={view === 'preview'}
                    muted={isLive}
                    controls={view === 'preview'}
                />
                {view === 'recording' && countdown > 0 && (
                    <div className="countdown-overlay">
                        <span className="countdown-text">{countdown}</span>
                    </div>
                )}
                {isRecording && (
                    <div className="recording-indicator">
                        <span className="recording-dot"></span>
                        REC {String(Math.floor(recordingTime / 60)).padStart(2, '0')}:{String(recordingTime % 60).padStart(2, '0')}
                    </div>
                )}
                 {view === 'recording' && isRecording && (
                    <div className="stop-button-container">
                        <button onClick={handleStopRecording} className="stop-button">Stop</button>
                    </div>
                )}
            </div>
        );
    };

    const renderUploadingView = () => (
        <div className="upload-view">
            <UploadCloudIcon className="icon"/>
            <p><strong>Drag & drop your video here</strong></p>
            <p className="or-text">or</p>
            <input
                type="file"
                id="videoUpload"
                accept="video/mp4,video/quicktime,video/x-m4v"
                onChange={handleFileUpload}
            />
            <label htmlFor="videoUpload">Choose File</label>
            <p className="info-text">Max file size 50 MB. For best results, upload in 720p under 20 MB.</p>
             <button onClick={() => setView('start')} className="cancel-btn">Cancel</button>
        </div>
    );

    const renderPreviewActions = () => (
        <div className="preview-actions-container">
            <button onClick={handleDeleteVideo} className="btn btn-danger">
                <Trash2Icon className="btn-icon-sm" /> Delete Video
            </button>
            <button onClick={() => { resetStateForRecording(); setView('start'); }} className="btn btn-secondary">
                <RefreshCwIcon className="btn-icon-sm" /> Re-record / Upload New
            </button>
        </div>
    );
    
    const renderPublishingOptions = () => (
         <div className="publishing-options">
            <h3>Publishing Options</h3>
            <div className="radio-group">
                {['Public', 'Schools Only', 'Dont Publish'].map(state => {
                    const id = state.replace(' ', '-');
                    return (
                        <div key={state} className="radio-option">
                            <input
                                type="radio"
                                id={id}
                                name="publishingState"
                                value={state}
                                checked={publishingState === state}
                                onChange={(e) => setPublishingState(e.target.value)}
                            />
                            <label htmlFor={id}>{state.replace('Dont', 'Don\'t')}</label>
                        </div>
                    );
                })}
            </div>
            <button onClick={handleSave} className="btn btn-success" style={{width: '100%', marginTop: '1.5rem'}}>
                Save Settings
            </button>
        </div>
    );

    const renderSimulationView = () => {
        let iconColorClass = '';
        let message = '';
        let title = '';
        let iconColor = '';

        switch(publishingState) {
            case 'Public':
                iconColorClass = 'green';
                message = 'Your video is public and visible on your candidate card and profile.';
                title = 'Public View';
                iconColor = 'rgb(34 197 94)';
                break;
            case 'Schools Only':
                iconColorClass = 'orange';
                message = 'On the listings page, schools see an orange icon. They can view the video on your detailed profile page.';
                title = 'Schools Only View';
                iconColor = 'rgb(249 115 22)';
                break;
            case 'Dont Publish':
                iconColorClass = 'gray';
                message = 'Your video is saved but not published. It is only visible to you.';
                title = 'Not Published';
                iconColor = 'rgb(107 114 128)';
                break;
        }

        return (
            <div className="simulation-view">
                <h3>How others see your video</h3>
                <div className="simulation-content">
                    <VideoIcon className={`simulation-icon ${iconColorClass}`} color={iconColor} />
                    <div className="simulation-text">
                        <h4>{title}</h4>
                        <p>{message}</p>
                    </div>
                </div>
            </div>
        );
    }

    const MainContent = () => {
        if (membershipTier === 'Basic') {
            return (
                <div className="feature-locked">
                    <h3>Feature Locked</h3>
                    <p>This feature is only available to Pro or Premium members.</p>
                    <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
                        Learn More
                    </button>
                </div>
            );
        }

        return (
            <>
                {view === 'start' && !videoUrl && renderStartView()}
                {(view === 'recording' || view === 'preview') && renderVideoArea()}
                {view === 'uploading' && renderUploadingView()}
                {view === 'preview' && videoUrl && renderPreviewActions()}
                
                {feedbackMessage.text && (
                    <div className={`feedback-message ${feedbackMessage.type === 'success' ? 'feedback-success' : 'feedback-error'}`}>
                        {feedbackMessage.text}
                    </div>
                )}
                
                {videoUrl && (
                    <>
                        {renderPublishingOptions()}
                        {renderSimulationView()}
                    </>
                )}
            </>
        );
    }

    return (
        <>
            <style>{AppStyles}</style>
            <div className="video-tool-container">
                <div className="content-wrapper">
                    <header className="header">
                        <h1>My Video Introduction</h1>
                        <p>Record or upload a 45-second video to introduce yourself.</p>
                    </header>
                    
                    <div className="membership-simulator">
                        <span>Simulate Membership:</span>
                        <select value={membershipTier} onChange={e => setMembershipTier(e.target.value)}>
                            <option value="Basic">Basic (Locked)</option>
                            <option value="Pro">Pro (Unlocked)</option>
                            <option value="Premium">Premium (Unlocked)</option>
                        </select>
                    </div>

                    <main className="main-content">
                        <MainContent />
                    </main>
                </div>

                {isModalOpen && (
                     <div className="modal-overlay">
                        <div className="modal-content">
                            <h2>Upgrade to Unlock</h2>
                            <p>The video introduction feature is only available to Pro or Premium members. Upgrade your plan to stand out!</p>
                            <button onClick={() => setIsModalOpen(false)} className="btn btn-primary" style={{width: '100%'}}>Got It</button>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

