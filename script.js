// ==========================================
// 1. SUPABASE CONFIGURATION
// ==========================================

const SUPABASE_URL = "https://bqirprrvfpczmoxpkpou.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_FfMx13CD7bavjekvPIDY1g_MrvehJap";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);


// ==========================================
// 2. HTML ELEMENTS
// ==========================================

const authSection = document.getElementById("authSection");
const appContainer = document.getElementById("appContainer");

const authForm = document.getElementById("authForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const authTitle = document.getElementById("authTitle");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const toggleAuthBtn = document.getElementById("toggleAuthBtn");
const authMessage = document.getElementById("authMessage");

const logoutBtn = document.getElementById("logoutBtn");

const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");


// ==========================================
// 3. AUTHENTICATION MODE
// ==========================================

let isRegisterMode = false;

toggleAuthBtn.addEventListener("click", () => {
    isRegisterMode = !isRegisterMode;

    authTitle.textContent = isRegisterMode
        ? "Create Account"
        : "Welcome Back";

    authSubmitBtn.textContent = isRegisterMode
        ? "Register"
        : "Login";

    toggleAuthBtn.textContent = isRegisterMode
        ? "Already have an account? Login"
        : "Don't have an account? Register";

    authMessage.textContent = "";
});


// ==========================================
// 4. REGISTER AND LOGIN
// ==========================================

authForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    authSubmitBtn.disabled = true;
    authMessage.textContent = "Please wait...";

    try {
        if (isRegisterMode) {

           const { data, error } =
                     await supabaseClient.auth.signUp({
                      email: email,
                     password: password,
          options: {
            emailRedirectTo: "https://warm-brigadeiros-91dc7e.netlify.app"
        }
    });
            if (error) throw error;

            authMessage.textContent =
                "Registration successful. Check your email if confirmation is required.";

        } else {

            const { data, error } =
                await supabaseClient.auth.signInWithPassword({
                    email: email,
                    password: password
                });

            if (error) throw error;

            authMessage.textContent = "Login successful!";
        }

    } catch (error) {

        authMessage.textContent = error.message;

    } finally {

        authSubmitBtn.disabled = false;
    }
});


// ==========================================
// 5. SHOW DASHBOARD OR LOGIN PAGE
// ==========================================

function showApplication(session) {

    if (session) {
        authSection.hidden = true;
        appContainer.hidden = false;
    } else {
        authSection.hidden = false;
        appContainer.hidden = true;
    }
}
// ==========================================
// LOAD FILES FROM SUPABASE
// ==========================================
// ==========================================
// LOAD AND DOWNLOAD FILES
// ==========================================

async function loadFiles() {

    const fileList = document.getElementById("fileList");
    const totalFiles = document.getElementById("totalFiles");
    const encryptedFiles = document.getElementById("encryptedFiles");

    if (!fileList) return;

    fileList.innerHTML = "";

    try {

        const { data, error } = await supabaseClient
            .from("files")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!data || data.length === 0) {

            fileList.innerHTML =
                '<tr><td colspan="4">No files uploaded yet.</td></tr>';

        } else {

            data.forEach(file => {

                const row = document.createElement("tr");

                const nameCell = document.createElement("td");
                nameCell.textContent = file.file_name;

                const sizeCell = document.createElement("td");
                sizeCell.textContent =
                    (file.file_size / 1024).toFixed(2) + " KB";

                const statusCell = document.createElement("td");
                statusCell.textContent = "Encrypted";

                const actionCell = document.createElement("td");

                const downloadBtn = document.createElement("button");
                downloadBtn.textContent = "Download";

                downloadBtn.addEventListener("click", async () => {

                    const password = prompt(
                        "Enter your vault password to decrypt this file:"
                    );

                    if (!password) return;

                    downloadBtn.disabled = true;
                    downloadBtn.textContent = "Decrypting...";

                    try {

                        // Download encrypted file from Supabase
                        const { data: encryptedFile, error: downloadError } =
                            await supabaseClient.storage
                                .from("encrypted-files")
                                .download(file.storage_path);

                        if (downloadError) throw downloadError;

                        // Decode saved salt and IV
                        const salt = base64ToArray(file.encryption_salt);
                        const iv = base64ToArray(file.encryption_iv);

                        // Decrypt inside browser
                        const decryptedBlob = await decryptFile(
                            encryptedFile,
                            password,
                            salt,
                            iv,
                            file.mime_type
                        );

                        // Download original file
                        const url = URL.createObjectURL(decryptedBlob);

                        const link = document.createElement("a");
                        link.href = url;
                        link.download = file.file_name;

                        document.body.appendChild(link);
                        link.click();
                        link.remove();

                        setTimeout(() => URL.revokeObjectURL(url), 1000);

                        alert("File decrypted and downloaded successfully!");

                    } catch (error) {

                        console.error("Download/decryption error:", error);

                        alert(
                            "Download or decryption failed. Check your password and try again.\n" +
                            error.message
                        );

                    } finally {

                        downloadBtn.disabled = false;
                        downloadBtn.textContent = "Download";
                    }
                });

                actionCell.appendChild(downloadBtn);

                row.append(
                    nameCell,
                    sizeCell,
                    statusCell,
                    actionCell
                );

                fileList.appendChild(row);

            });
        }

        if (totalFiles) {
            totalFiles.textContent = data.length;
        }

        if (encryptedFiles) {
            encryptedFiles.textContent = data.length;
        }

    } catch (error) {

        console.error("Loading files error:", error);

        fileList.innerHTML =
            '<tr><td colspan="5">Unable to load files.</td></tr>';
    }
}

// ==========================================
// 6. CHECK LOGIN SESSION
// ==========================================

async function checkSession() {

    const { data, error } =
        await supabaseClient.auth.getSession();

    if (error) {
        console.error("Session error:", error.message);
        return;
    }

    showApplication(data.session);
}

checkSession();


// ==========================================
// 7. LISTEN FOR LOGIN/LOGOUT CHANGES
// ==========================================
supabaseClient.auth.onAuthStateChange((event, session) => {
    showApplication(session);

    if (session && event === "SIGNED_IN") {
        loadFiles();
    }
});




// ==========================================
// 8. LOGOUT
// ==========================================


// ==========================================
// 8. LOGOUT
// ==========================================

logoutBtn.addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Logout failed: " + error.message);
    }
});




// ==========================================
// 9. AES-GCM ENCRYPTION
// ==========================================

// Convert a password into an AES-256 encryption key
async function deriveEncryptionKey(password, salt) {

    const passwordData = new TextEncoder().encode(password);

    const keyMaterial = await crypto.subtle.importKey(
        "raw",
        passwordData,
        "PBKDF2",
        false,
        ["deriveKey"]
    );

    return await crypto.subtle.deriveKey(
        {
            name: "PBKDF2",
            salt: salt,
            iterations: 310000,
            hash: "SHA-256"
        },
        keyMaterial,
        {
            name: "AES-GCM",
            length: 256
        },
        false,
        ["encrypt", "decrypt"]
    );
}
// ==========================================
// DECRYPT FILE IN BROWSER
// ==========================================

function base64ToArray(base64) {
    return Uint8Array.from(atob(base64), char =>
        char.charCodeAt(0)
    );
}

async function decryptFile(encryptedBlob, password, salt, iv, mimeType) {

    const saltBytes = new Uint8Array(salt);
    const ivBytes = new Uint8Array(iv);

    // Derive the same encryption key
    const key = await deriveEncryptionKey(password, saltBytes);

    // Read encrypted file
    const encryptedData = await encryptedBlob.arrayBuffer();

    // Decrypt file
    const decryptedData = await crypto.subtle.decrypt(
        {
            name: "AES-GCM",
            iv: ivBytes
        },
        key,
        encryptedData
    );

    return new Blob([decryptedData], {
        type: mimeType || "application/octet-stream"
    });
}

// Encrypt the selected file
async function encryptFile(file, password) {

    // Generate a random salt
    const salt = crypto.getRandomValues(
        new Uint8Array(16)
    );

    // Generate a random initialization vector
    const iv = crypto.getRandomValues(
        new Uint8Array(12)
    );

    // Derive the encryption key
    const key = await deriveEncryptionKey(password, salt);

    // Read the original file
    const fileData = await file.arrayBuffer();

    // Encrypt the file in the browser
    const encryptedData = await crypto.subtle.encrypt(
        {
            name: "AES-GCM",
            iv: iv
        },
        key,
        fileData
    );

    return {
        encryptedBlob: new Blob([encryptedData], {
            type: "application/octet-stream"
        }),
        salt: Array.from(salt),
        iv: Array.from(iv)
    };
}


// ==========================================
// 10. FILE SELECTION
// ==========================================

if (fileInput) {

    fileInput.addEventListener("change", () => {

        const file = fileInput.files[0];

        const fileName = document.getElementById("fileName");

        if (file) {
            console.log("Selected file:", file.name);

            if (fileName) {
                fileName.textContent = file.name;
            }
        }
    });
}


// ==========================================
// 11. ENCRYPT FILE BUTTON
// ==========================================

// ==========================================
// UPLOAD ENCRYPTED FILE TO SUPABASE
// ==========================================

function arrayToBase64(bytes) {
    return btoa(String.fromCharCode(...bytes));
}

if (uploadBtn) {
    uploadBtn.addEventListener("click", async () => {
        const file = fileInput.files[0];

        if (!file) {
            alert("Please select a file first.");
            return;
        }

        const vaultPassword = prompt(
            "Enter your vault password (minimum 12 characters):"
        );

        if (!vaultPassword || vaultPassword.length < 12) {
            alert("Password must contain at least 12 characters.");
            return;
        }

        uploadBtn.disabled = true;
        uploadBtn.textContent = "Encrypting and uploading...";

        let uploadedPath = null;

        try {
            // 1. Get logged-in user
            const { data: userData, error: userError } =
                await supabaseClient.auth.getUser();

            if (userError) throw userError;

            const user = userData.user;

            if (!user) {
                throw new Error("Please log in first.");
            }

            // 2. Encrypt file in browser
            const encrypted = await encryptFile(file, vaultPassword);

            // 3. Create unique storage path
            const storagePath =
                `${user.id}/${crypto.randomUUID()}.enc`;

            // 4. Upload encrypted file
            const { error: uploadError } =
                await supabaseClient.storage
                    .from("encrypted-files")
                    .upload(storagePath, encrypted.encryptedBlob, {
                        contentType: "application/octet-stream",
                        upsert: false
                    });

            if (uploadError) throw uploadError;

            uploadedPath = storagePath;

            // 5. Save file information in database
            const { error: dbError } = await supabaseClient
                .from("files")
                .insert({
                    user_id: user.id,
                    file_name: file.name,
                    storage_path: storagePath,
                    file_size: file.size,
                    mime_type: file.type || "application/octet-stream",
                    encryption_iv: arrayToBase64(encrypted.iv),
                    encryption_salt: arrayToBase64(encrypted.salt)
                });

            if (dbError) throw dbError;

            alert("Success! Your encrypted file is uploaded to the cloud.");

            fileInput.value = "";

        } catch (error) {
            console.error("Upload error:", error);

            // Remove uploaded object if database insertion failed
            if (uploadedPath) {
                await supabaseClient.storage
                    .from("encrypted-files")
                    .remove([uploadedPath]);
            }

            alert("Upload failed: " + error.message);

        } finally {
            uploadBtn.disabled = false;
            uploadBtn.textContent = "Encrypt & Upload";
        }
    });
}

// ==========================================
// 12. SINGLE-PAGE DASHBOARD NAVIGATION
// ==========================================

function showPage(pageName) {

    const welcomeSection = document.querySelector(".welcome");
    const statsSection = document.querySelector(".stats");
    const uploadSection = document.getElementById("upload");
    const filesSection = document.getElementById("files");

    const pageTitle = document.querySelector(".topbar h1");
    const pageDescription = document.querySelector(".topbar-description");

    // Hide all content sections
    welcomeSection.hidden = true;
    statsSection.hidden = true;
    uploadSection.hidden = true;
    filesSection.hidden = true;

    // Show the selected page
    if (pageName === "dashboard") {

        welcomeSection.hidden = false;
        statsSection.hidden = false;

        pageTitle.textContent = "Dashboard";
        pageDescription.textContent =
            "Manage your files in a secure environment.";

    } else if (pageName === "upload") {

        uploadSection.hidden = false;

        pageTitle.textContent = "Upload Files";
        pageDescription.textContent =
            "Encrypt and securely upload your files.";

    } else if (pageName === "files") {

        filesSection.hidden = false;

        pageTitle.textContent = "My Files";
        pageDescription.textContent =
            "View and manage your encrypted files.";

        loadFiles();
    }

    // Highlight selected sidebar menu
    const menuLinks = document.querySelectorAll(".sidebar-nav a");

    menuLinks.forEach(link => {
        link.classList.remove("active");

        if (
            (pageName === "dashboard" && link.getAttribute("href") === "#") ||
            (pageName === "upload" && link.getAttribute("href") === "#upload") ||
            (pageName === "files" && link.getAttribute("href") === "#files")
        ) {
            link.classList.add("active");
        }
    });
}


// Sidebar click events
document.querySelectorAll(".sidebar-nav a").forEach(link => {

    link.addEventListener("click", (event) => {

        event.preventDefault();

        const target = link.getAttribute("href");

        if (target === "#") {
            showPage("dashboard");
        }

        else if (target === "#upload") {
            showPage("upload");
        }

        else if (target === "#files") {
            showPage("files");
        }

    });

});


// Display dashboard when user logs in
const originalShowApplication = showApplication;

showApplication = function(session) {

    const wasHidden = appContainer.hidden;

    originalShowApplication(session);

    if (session && wasHidden) {
        showPage("dashboard");
    }
};
// Dashboard Upload File button
const dashboardUploadBtn = document.querySelector(".welcome button");

if (dashboardUploadBtn) {
    dashboardUploadBtn.addEventListener("click", () => {
        showPage("upload");
    });
}
// Dashboard Upload File Link
const dashboardUploadLink = document.querySelector(".welcome-btn");

if (dashboardUploadLink) {
    dashboardUploadLink.addEventListener("click", function(event) {
        event.preventDefault();
        showPage("upload");
    });
}