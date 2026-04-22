import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, onSnapshot, doc, updateDoc, setDoc, query, where } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-storage.js";

const firebaseConfig = {
    apiKey: "AIzaSyAy4Tv1qSGM0R7OpHINnU0s6haOw8OxOps",
    authDomain: "dev-workflow-4baee.firebaseapp.com",
    projectId: "dev-workflow-4baee",
    storageBucket: "dev-workflow-4baee.firebasestorage.app",
    messagingSenderId: "188602656391",
    appId: "1:188602656391:web:71ac35982646a541d57a22",
    measurementId: "G-P4FVQJ9RN6"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

window.auth = auth;
window.db = db;
window.storage = storage;

window.navigate = function(viewId) {
    document.querySelectorAll('.view').forEach(view => {
        view.classList.add('hidden');
    });

    const targetView = document.getElementById(`view-${viewId}`);
    if (targetView) {
        targetView.classList.remove('hidden');
    }

    history.pushState(null, null, `#${viewId}`);
};

window.addEventListener('DOMContentLoaded', () => {
    const hash = window.location.hash.substring(1) || 'dashboard';
    window.navigate(hash);
});

window.addEventListener('popstate', () => {
    const hash = window.location.hash.substring(1) || 'dashboard';
    window.navigate(hash);
});

let currentUser = null;

onAuthStateChanged(auth, (user) => {
    currentUser = user;
    if (user) {
        document.querySelectorAll('.auth-only').forEach(el => el.classList.remove('hidden'));
        document.querySelectorAll('.guest-only').forEach(el => el.classList.add('hidden'));
        if (window.location.hash === '#login' || window.location.hash === '#register' || !window.location.hash) {
            window.navigate('dashboard');
        }
        loadWorkflows();
    } else {
        document.querySelectorAll('.auth-only').forEach(el => el.classList.add('hidden'));
        document.querySelectorAll('.guest-only').forEach(el => el.classList.remove('hidden'));
        if (window.location.hash !== '#login' && window.location.hash !== '#register') {
            window.navigate('login');
        }
        if(workflowsUnsubscribe) workflowsUnsubscribe();
        if(workflowListEl) {
            workflowListEl.innerHTML = '';
            workflowListEl.appendChild(emptyStateEl);
        }
    }
});

const originalNavigate = window.navigate;
window.navigate = function(viewId) {
    if (!currentUser && viewId !== 'login' && viewId !== 'register') {
        viewId = 'login';
    }
    if (currentUser && (viewId === 'login' || viewId === 'register')) {
        viewId = 'dashboard';
    }
    originalNavigate(viewId);
};

document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');
    try {
        await signInWithEmailAndPassword(auth, email, password);
        errorEl.classList.add('hidden');
    } catch (error) {
        errorEl.textContent = "Erro ao entrar: " + error.message;
        errorEl.classList.remove('hidden');
    }
});

document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const errorEl = document.getElementById('register-error');
    try {
        await createUserWithEmailAndPassword(auth, email, password);
        errorEl.classList.add('hidden');
    } catch (error) {
        errorEl.textContent = "Erro ao cadastrar: " + error.message;
        errorEl.classList.remove('hidden');
    }
});

const logoutHandler = async () => {
    try {
        await signOut(auth);
    } catch (error) {
        console.error("Erro ao sair", error);
    }
};
document.getElementById('logout-btn')?.addEventListener('click', logoutHandler);
document.getElementById('logout-btn-mobile')?.addEventListener('click', () => {
    logoutHandler();
    closeMobileMenu();
});

window.getCurrentUser = () => currentUser;

const workflowListEl = document.getElementById('workflow-list');
const emptyStateEl = document.getElementById('workflow-empty-state');
const modalNewWorkflow = document.getElementById('modal-new-workflow');
let workflowsUnsubscribe = null;

document.getElementById('btn-new-workflow')?.addEventListener('click', () => {
    modalNewWorkflow.classList.remove('hidden');
    document.getElementById('new-workflow-name').focus();
});
document.getElementById('btn-cancel-new')?.addEventListener('click', () => {
    modalNewWorkflow.classList.add('hidden');
    document.getElementById('form-new-workflow').reset();
});

document.getElementById('form-new-workflow')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const name = document.getElementById('new-workflow-name').value;
    try {
        await addDoc(collection(db, 'workflows'), {
            name: name,
            userId: currentUser.uid,
            createdAt: new Date(),
            blocks: []
        });
        modalNewWorkflow.classList.add('hidden');
        document.getElementById('form-new-workflow').reset();
    } catch (error) {
        console.error("Erro ao criar fluxo:", error);
        alert("Erro ao criar fluxo.");
    }
});

function loadWorkflows() {
    if (!currentUser) return;

    if (workflowsUnsubscribe) {
        workflowsUnsubscribe();
    }

    const q = query(collection(db, 'workflows')); // Public workspace for collaboration
    workflowsUnsubscribe = onSnapshot(q, (snapshot) => {
        if(!workflowListEl) return;
        workflowListEl.innerHTML = '';

        if (snapshot.empty) {
            workflowListEl.appendChild(emptyStateEl);
            emptyStateEl.style.display = 'block';
        } else {
            emptyStateEl.style.display = 'none';
            snapshot.forEach((doc) => {
                const data = doc.data();
                const card = document.createElement('div');
                card.className = "bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md hover:shadow-lg transition cursor-pointer border border-gray-200 dark:border-gray-700 flex flex-col justify-between";
                card.innerHTML = `
                    <div>
                        <h3 class="text-xl font-semibold mb-2">${data.name}</h3>
                        <p class="text-sm text-gray-500 dark:text-gray-400">Criado em: ${data.createdAt?.toDate().toLocaleDateString() || 'N/A'}</p>
                    </div>
                    <div class="mt-4 flex justify-end">
                        <button class="text-primary hover:underline font-medium text-sm">Abrir Editor &rarr;</button>
                    </div>
                `;
                card.addEventListener('click', () => openEditor(doc.id, data.name));
                workflowListEl.appendChild(card);
            });
        }
    });
}

window.openEditor = function(workflowId, workflowName) {
    window.currentWorkflowId = workflowId;
    document.getElementById('editor-title').textContent = workflowName;
    navigate('editor');
    if(window.loadEditorData) window.loadEditorData(workflowId);
};

const editorCanvas = document.getElementById('editor-canvas');
const editorEmptyState = document.getElementById('editor-empty-state');
let sortableInstance = null;

function initSortable() {
    if(!editorCanvas) return;
    if (sortableInstance) sortableInstance.destroy();

    sortableInstance = new Sortable(editorCanvas, {
        animation: 150,
        ghostClass: 'bg-blue-100',
        dragClass: 'opacity-50',
        onEnd: function (evt) {
            if(window.handleBlockReorder) {
                window.handleBlockReorder(evt.oldIndex, evt.newIndex);
            }
        }
    });
}

initSortable();

let currentEditorUnsubscribe = null;
let currentBlocks = [];

window.loadEditorData = function(workflowId) {
    if (currentEditorUnsubscribe) {
        currentEditorUnsubscribe();
    }

    const workflowRef = doc(db, 'workflows', workflowId);

    currentEditorUnsubscribe = onSnapshot(workflowRef, (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            currentBlocks = data.blocks || [];
            renderBlocks();
        }
    });
};

function renderBlocks() {
    if(!editorCanvas) return;
    const children = Array.from(editorCanvas.children);
    children.forEach(child => {
        if (child.id !== 'editor-empty-state') {
            editorCanvas.removeChild(child);
        }
    });

    if (currentBlocks.length === 0) {
        editorEmptyState.style.display = 'block';
    } else {
        editorEmptyState.style.display = 'none';

        currentBlocks.forEach((block, index) => {
            const blockEl = document.createElement('div');
            blockEl.className = "bg-white dark:bg-gray-700 p-4 rounded-md shadow flex justify-between items-center cursor-move border-l-4 border-primary";
            blockEl.dataset.id = block.id;

            let dateText = block.deadline ? new Date(block.deadline).toLocaleDateString() : 'Sem prazo';
            let dateClass = "text-sm text-gray-500 dark:text-gray-400";
            if(block.deadline && new Date(block.deadline) < new Date()) {
                dateClass = "text-sm text-red-500 font-bold";
                dateText += " (Atrasado)";
            }

            blockEl.innerHTML = `
                <div>
                    <h4 class="font-bold text-lg">${block.title}</h4>
                    <p class="${dateClass}">${dateText}</p>
                </div>
                <div class="space-x-2">
                    <button class="text-sm bg-gray-200 dark:bg-gray-600 px-2 py-1 rounded hover:bg-gray-300 dark:hover:bg-gray-500" onclick="openBlockModal('${block.id}')">Editar</button>
                    <button class="text-sm bg-red-100 text-red-600 px-2 py-1 rounded hover:bg-red-200" onclick="deleteBlock('${block.id}')">Excluir</button>
                </div>
            `;
            editorCanvas.appendChild(blockEl);
        });
    }
    initSortable();
}

document.getElementById('btn-add-block')?.addEventListener('click', async () => {
    if (!window.currentWorkflowId) return;

    const newBlock = {
        id: 'block_' + Date.now(),
        title: 'Nova Etapa',
        notes: '',
        deadline: '',
        fileUrl: '',
        fileName: ''
    };

    const updatedBlocks = [...currentBlocks, newBlock];
    const workflowRef = doc(db, 'workflows', window.currentWorkflowId);

    try {
        await updateDoc(workflowRef, { blocks: updatedBlocks });
    } catch (error) {
        console.error("Erro ao adicionar bloco:", error);
    }
});

window.deleteBlock = async function(blockId) {
    if (!window.currentWorkflowId) return;

    const updatedBlocks = currentBlocks.filter(b => b.id !== blockId);
    const workflowRef = doc(db, 'workflows', window.currentWorkflowId);

    try {
        await updateDoc(workflowRef, { blocks: updatedBlocks });
    } catch (error) {
        console.error("Erro ao remover bloco:", error);
    }
}

window.handleBlockReorder = async function(oldIndex, newIndex) {
    if (!window.currentWorkflowId || oldIndex === newIndex) return;

    // Sortable JS indices include the hidden empty-state div if it's the first child.
    // Adjust indices to map to the array correctly.
    let arrayOldIndex = oldIndex;
    let arrayNewIndex = newIndex;
    const hasEmptyState = document.getElementById('editor-empty-state') !== null;
    if (hasEmptyState) {
        arrayOldIndex--;
        arrayNewIndex--;
    }

    if (arrayOldIndex < 0 || arrayOldIndex >= currentBlocks.length || arrayNewIndex < 0 || arrayNewIndex >= currentBlocks.length) {
        return;
    }

    const movedItem = currentBlocks.splice(arrayOldIndex, 1)[0];
    currentBlocks.splice(arrayNewIndex, 0, movedItem);

    const workflowRef = doc(db, 'workflows', window.currentWorkflowId);
    try {
        await updateDoc(workflowRef, { blocks: currentBlocks });
    } catch (error) {
        console.error("Erro ao reordenar:", error);
        renderBlocks();
    }
};

const modalEditBlock = document.getElementById('modal-edit-block');
const formEditBlock = document.getElementById('form-edit-block');
let editingBlockIndex = -1;

window.openBlockModal = function(blockId) {
    const blockIndex = currentBlocks.findIndex(b => b.id === blockId);
    if (blockIndex === -1) return;
    editingBlockIndex = blockIndex;
    const block = currentBlocks[blockIndex];

    document.getElementById('edit-block-id').value = block.id;
    document.getElementById('edit-block-title').value = block.title || '';
    document.getElementById('edit-block-notes').value = block.notes || '';
    document.getElementById('edit-block-deadline').value = block.deadline || '';

    document.getElementById('edit-block-file').value = '';
    document.getElementById('upload-status').textContent = '';
    const fileContainer = document.getElementById('current-file-container');
    if (block.fileUrl) {
        fileContainer.classList.remove('hidden');
        const link = document.getElementById('current-file-link');
        link.href = block.fileUrl;
        link.textContent = block.fileName || 'Anexo';
    } else {
        fileContainer.classList.add('hidden');
    }

    modalEditBlock.classList.remove('hidden');
};

document.getElementById('btn-cancel-edit')?.addEventListener('click', () => {
    modalEditBlock.classList.add('hidden');
    editingBlockIndex = -1;
});

document.getElementById('btn-remove-file')?.addEventListener('click', () => {
    if (editingBlockIndex === -1) return;
    currentBlocks[editingBlockIndex].fileUrl = '';
    currentBlocks[editingBlockIndex].fileName = '';
    document.getElementById('current-file-container').classList.add('hidden');
});

formEditBlock?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (editingBlockIndex === -1 || !window.currentWorkflowId) return;

    const fileInput = document.getElementById('edit-block-file');
    const uploadStatus = document.getElementById('upload-status');
    const btnSubmit = formEditBlock.querySelector('button[type="submit"]');

    let fileUrl = currentBlocks[editingBlockIndex].fileUrl || '';
    let fileName = currentBlocks[editingBlockIndex].fileName || '';

    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Salvando...';

    try {
        if (fileInput.files.length > 0) {
            const file = fileInput.files[0];
            uploadStatus.textContent = 'Enviando arquivo...';
            const storageRef = ref(storage, `workflows/${window.currentWorkflowId}/${file.name}_${Date.now()}`);
            const snapshot = await uploadBytes(storageRef, file);
            fileUrl = await getDownloadURL(snapshot.ref);
            fileName = file.name;
        }

        currentBlocks[editingBlockIndex].title = document.getElementById('edit-block-title').value;
        currentBlocks[editingBlockIndex].notes = document.getElementById('edit-block-notes').value;
        currentBlocks[editingBlockIndex].deadline = document.getElementById('edit-block-deadline').value;
        currentBlocks[editingBlockIndex].fileUrl = fileUrl;
        currentBlocks[editingBlockIndex].fileName = fileName;

        const workflowRef = doc(db, 'workflows', window.currentWorkflowId);
        await updateDoc(workflowRef, { blocks: currentBlocks });

        modalEditBlock.classList.add('hidden');
    } catch (error) {
        console.error("Erro ao salvar bloco:", error);
        alert("Erro ao salvar: " + error.message);
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.textContent = 'Salvar';
        uploadStatus.textContent = '';
    }
});

document.getElementById('btn-export-ics')?.addEventListener('click', () => {
    if (editingBlockIndex === -1) return;
    const block = currentBlocks[editingBlockIndex];

    const title = document.getElementById('edit-block-title').value || block.title;
    const notes = document.getElementById('edit-block-notes').value || block.notes;
    const deadlineStr = document.getElementById('edit-block-deadline').value || block.deadline;

    if (!deadlineStr) {
        alert("Defina um prazo para exportar o evento.");
        return;
    }

    const startDate = new Date(deadlineStr);
    startDate.setHours(9, 0, 0);
    const endDate = new Date(startDate);
    endDate.setHours(10, 0, 0);

    const formatDateICS = (date) => {
        return date.toISOString().replace(/-|:/g, '').split('.')[0] + 'Z';
    };

    const icsString = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Visual Workflow Manager//PT",
        "BEGIN:VEVENT",
        `UID:${block.id}@visualworkflow`,
        `DTSTAMP:${formatDateICS(new Date())}`,
        `DTSTART:${formatDateICS(startDate)}`,
        `DTEND:${formatDateICS(endDate)}`,
        `SUMMARY:Prazo: ${title}`,
        `DESCRIPTION:${notes}`,
        "END:VEVENT",
        "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([icsString], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prazo_${title.replace(/\s+/g, '_')}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});
