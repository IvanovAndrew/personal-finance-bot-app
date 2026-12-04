import React, { useRef, useState } from "react";
import { commonStyles } from "../../App.styles";

interface QrInputGridProps {
    imageBytes: Uint8Array | null;
    setImageBytes: (bytes: Uint8Array | null) => void;
}

async function fileToUint8Array(file: File): Promise<Uint8Array> {
    const buffer = await file.arrayBuffer();
    return new Uint8Array(buffer);
}

function extractImageFileFromClipboard(event: React.ClipboardEvent<HTMLDivElement>): File | null {
    const items = event.clipboardData?.items;
    if (!items) {
        return null;
    }

    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === "file" && item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
                return file;
            }
        }
    }

    return null;
}

export const QrInputGrid: React.FC<QrInputGridProps> = ({
                                                            imageBytes,
                                                            setImageBytes,
                                                        }) => {
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const [isFocused, setIsFocused] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const handleImageFile = async (file: File) => {
        try {
            const bytes = await fileToUint8Array(file);
            setImageBytes(bytes);
            setStatusMessage(null);
        } catch {
            setStatusMessage("Failed to read image from clipboard.");
        }
    };

    const handlePaste = async (event: React.ClipboardEvent<HTMLDivElement>) => {
        const imageFile = extractImageFileFromClipboard(event);
        if (!imageFile) {
            setStatusMessage("Clipboard does not contain an image.");
            return;
        }

        event.preventDefault();
        await handleImageFile(imageFile);
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) {
            return;
        }

        await handleImageFile(file);
        event.target.value = "";
    };

    const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        setImageBytes(null);
        setStatusMessage(null);
    };

    return (
        <div style={commonStyles.card}>
            <div style={commonStyles.cardTitle}>QR Code</div>
            <p style={commonStyles.cardSub}>Paste image from clipboard (Ctrl+V / Cmd+V)</p>

            <div
                tabIndex={0}
                onPaste={handlePaste}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                aria-label="Paste QR code image from clipboard"
                style={{
                    ...commonStyles.input,
                    minHeight: 110,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    cursor: "pointer",
                    outline: "none",
                    borderStyle: "dashed",
                    borderColor: isFocused ? "#4a90e2" : undefined,
                    textAlign: "center",
                }}
            >
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                />

                {imageBytes ? (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                        <div>Image attached ({(imageBytes.byteLength / 1024).toFixed(1)} KB)</div>
                        <div style={{ fontSize: 12, opacity: 0.75 }}>
                            Click to replace or press Ctrl+V / Cmd+V
                        </div>
                        <button type="button" onClick={handleClear}>
                            Clear
                        </button>
                    </div>
                ) : (
                    <div>
                        <div>Click here and press Ctrl+V / Cmd+V to paste QR image</div>
                        <div style={{ fontSize: 12, opacity: 0.75 }}>or click to pick an image file</div>
                    </div>
                )}
            </div>

            {statusMessage && (
                <div style={{ marginTop: 6, fontSize: 12 }}>
                    {statusMessage}
                </div>
            )}
        </div>
    );
};