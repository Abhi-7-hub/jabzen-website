import React, { useState, useEffect } from "react";
import { auth } from "./firebase/config";
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  updateProfile
} from "firebase/auth";
import ArticleEditor from "./components/ArticleEditor";
import ManagePosts from "./components/ManagePosts";
import AdminPanel from "./components/AdminPanel";
import { PenTool, Library, Settings, LogOut, Lock, User, Mail, Sparkles, RefreshCw } from "lucide-react";

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("write");
  const [editingPost, setEditingPost] = useState(null);
  const [modalConfig, setModalConfig] = useState(null); // { type, title, message, onClose }

  const showStatusModal = (type, message, onClose = null, onAction = null) => {
    let title = "Notification";
    if (type === "success") title = "✅ Article Published Successfully";
    else if (type === "blocked") title = "❌ Publishing Blocked";
    else if (type === "updated") title = "✅ Article Updated Successfully";
    else if (type === "deleted") title = "🗑 Article Deleted Successfully";
    else if (type === "failed") title = "❌ Operation Failed";

    setModalConfig({ type, title, message, onClose, onAction });
  };

  // Auth form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setAuthError("");
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    try {
      if (isRegisterMode) {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCred.user, {
          displayName: name || "Author",
          photoURL: `https://ui-avatars.com/api/?name=${encodeURIComponent(name || "Author")}&background=10b981&color=fff`
        });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleSignOut = () => {
    signOut(auth);
    setActiveTab("write");
  };

  const handleEditPost = (post) => {
    setEditingPost(post);
    setActiveTab("write");
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-gray-400">
        <RefreshCw className="w-10 h-10 mb-4 animate-spin text-emerald-500" />
        <p className="font-bold text-lg">Initializing Content Dashboard...</p>
      </div>
    );
  }

  // Render Login Card if not logged in
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 selection:bg-emerald-500/30">
        {/* Decorative background gradients */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl -z-10 animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl -z-10"></div>

        <div className="bg-slate-900/40 border border-slate-800 backdrop-blur-md rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl mb-2 text-emerald-400">
              <Sparkles className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">JABZEN PUBLISHING</h1>
            <p className="text-sm text-gray-400">Content Intelligence & Quality System</p>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {isRegisterMode && (
              <div>
                <label className="block text-xs font-bold text-gray-400 mb-1.5 uppercase tracking-wider">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 w-4.5 h-4.5 text-gray-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter display name"
                    className="w-full bg-slate-950/60 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 placeholder-gray-600"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-400 mb-1.5 uppercase tracking-wider">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 w-4.5 h-4.5 text-gray-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="writer@jabzen.com"
                  className="w-full bg-slate-950/60 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 placeholder-gray-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-400 mb-1.5 uppercase tracking-wider">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 w-4.5 h-4.5 text-gray-500" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-950/60 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 placeholder-gray-600"
                />
              </div>
            </div>

            {authError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-lg font-medium">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-bold text-sm rounded-xl cursor-pointer transition shadow-lg shadow-emerald-600/10"
            >
              {isRegisterMode ? "Create Author Profile" : "Author Sign In"}
            </button>
          </form>

          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-slate-800"></div>
            <span className="flex-shrink mx-4 text-gray-500 text-xs font-bold">OR</span>
            <div className="flex-grow border-t border-slate-800"></div>
          </div>

          <button
            onClick={handleGoogleLogin}
            className="w-full py-2.5 bg-slate-950 hover:bg-slate-850 border border-slate-800 text-gray-300 hover:text-white font-bold text-sm rounded-xl cursor-pointer transition flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>

          <p className="text-center text-xs text-gray-500 font-medium">
            {isRegisterMode ? "Already have an account?" : "Need an author profile?"}{" "}
            <button
              onClick={() => {
                setIsRegisterMode(!isRegisterMode);
                setAuthError("");
              }}
              className="text-emerald-400 hover:text-emerald-300 font-bold underline cursor-pointer"
            >
              {isRegisterMode ? "Sign In" : "Register Now"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  if (activeTab === "write") {
    return (
      <div className="min-h-screen bg-slate-950 text-gray-300 flex flex-col font-sans selection:bg-emerald-500/20">
        <ArticleEditor 
          editingPost={editingPost} 
          onNavigateToManage={() => {
            setActiveTab("manage");
            setEditingPost(null);
          }} 
          showStatusModal={showStatusModal}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-gray-300 flex flex-col font-sans selection:bg-emerald-500/20">
      {/* Top Navigation Header */}
      <header className="sticky top-0 bg-slate-950/80 backdrop-blur-md border-b border-slate-900 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-white tracking-wider">JABZEN ENGINE</h1>
            <p className="text-[10px] text-gray-400 uppercase tracking-widest font-semibold mt-0.5">Quality Assurance Dashboard</p>
          </div>
        </div>

        {/* Tab Selection Navigation */}
        <nav className="hidden md:flex bg-slate-900 border border-slate-800 p-1 rounded-xl gap-1">
          <button
            onClick={() => {
              setActiveTab("write");
              setEditingPost(null);
            }}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
              activeTab === "write" 
                ? "bg-slate-850 text-white shadow-sm border border-slate-800" 
                : "text-gray-400 hover:text-white"
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            Writer
          </button>
          <button
            onClick={() => setActiveTab("manage")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
              activeTab === "manage" 
                ? "bg-slate-850 text-white shadow-sm border border-slate-800" 
                : "text-gray-400 hover:text-white"
            }`}
          >
            <Library className="w-3.5 h-3.5" />
            My Posts
          </button>
          <button
            onClick={() => setActiveTab("settings")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
              activeTab === "settings" 
                ? "bg-slate-850 text-white shadow-sm border border-slate-800" 
                : "text-gray-400 hover:text-white"
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            Engine Settings
          </button>
        </nav>

        {/* User profile dropdown & signout */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <img 
              src={user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || "Author")}`} 
              alt="Author profile"
              className="w-8 h-8 rounded-full object-cover border border-slate-800"
            />
            <div className="hidden sm:block text-left">
              <div className="text-xs font-bold text-white leading-none">{user.displayName || "Author"}</div>
              <div className="text-[10px] text-gray-500 mt-1 leading-none truncate max-w-[120px]">{user.email}</div>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign Out"
            className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 hover:border-red-500/20 hover:text-red-400 rounded-xl transition cursor-pointer text-gray-400"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile navigation tab row */}
      <nav className="md:hidden sticky top-[65px] bg-slate-950 border-b border-slate-900 p-2 z-40 flex justify-around">
        <button
          onClick={() => {
            setActiveTab("write");
            setEditingPost(null);
          }}
          className={`flex-1 py-2 text-xs font-bold flex flex-col items-center gap-1 cursor-pointer ${
            activeTab === "write" ? "text-emerald-400" : "text-gray-400"
          }`}
        >
          <PenTool className="w-4 h-4" />
          Writer
        </button>
        <button
          onClick={() => setActiveTab("manage")}
          className={`flex-1 py-2 text-xs font-bold flex flex-col items-center gap-1 cursor-pointer ${
            activeTab === "manage" ? "text-emerald-400" : "text-gray-400"
          }`}
        >
          <Library className="w-4 h-4" />
          My Posts
        </button>
        <button
          onClick={() => setActiveTab("settings")}
          className={`flex-1 py-2 text-xs font-bold flex flex-col items-center gap-1 cursor-pointer ${
            activeTab === "settings" ? "text-emerald-400" : "text-gray-400"
          }`}
        >
          <Settings className="w-4 h-4" />
          Settings
        </button>
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8">
        <div className="animate-fade-in">
          {activeTab === "write" && (
            <ArticleEditor 
              editingPost={editingPost} 
              onNavigateToManage={() => setActiveTab("manage")} 
              showStatusModal={showStatusModal}
            />
          )}
          {activeTab === "manage" && (
            <ManagePosts 
              onEditPost={handleEditPost} 
              showStatusModal={showStatusModal}
            />
          )}
          {activeTab === "settings" && (
            <AdminPanel 
              showStatusModal={showStatusModal}
            />
          )}
        </div>
      </main>

      {modalConfig && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full text-center space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center text-xl ${
              modalConfig.type === "success" || modalConfig.type === "updated"
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                : modalConfig.type === "deleted"
                ? "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                : "bg-red-500/10 text-red-400 border border-red-500/20"
            }`}>
              {modalConfig.type === "success" || modalConfig.type === "updated" ? "✓" : modalConfig.type === "deleted" ? "🗑" : "✕"}
            </div>
            <div className="space-y-2">
              <h3 className="text-white font-extrabold text-lg">{modalConfig.title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed whitespace-pre-line">{modalConfig.message}</p>
            </div>
            <div className="flex gap-3">
              {modalConfig.onAction && (
                <button
                  onClick={() => {
                    const action = modalConfig.onAction;
                    setModalConfig(null);
                    action();
                  }}
                  className="flex-grow py-2.5 bg-[#6F8F72] hover:bg-[#5A785D] text-white font-bold text-xs rounded-xl cursor-pointer transition"
                >
                  Force Publish (Free Trial)
                </button>
              )}
              <button
                onClick={() => {
                  const onCloseAction = modalConfig.onClose;
                  setModalConfig(null);
                  if (onCloseAction) onCloseAction();
                }}
                className={`${modalConfig.onAction ? 'px-4' : 'w-full'} py-2.5 bg-slate-850 hover:bg-slate-800 text-white font-bold text-xs rounded-xl cursor-pointer transition border border-slate-800`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
