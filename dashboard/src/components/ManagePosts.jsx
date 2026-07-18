import React, { useState, useEffect } from "react";
import { getAuthorBlogs, deleteBlogPost } from "../firebase/client";
import { auth } from "../firebase/config";
import { FileText, Pencil, Trash2, Calendar, Shield, RefreshCw } from "lucide-react";

export default function ManagePosts({ onEditPost, showStatusModal }) {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  async function loadBlogs() {
    const user = auth.currentUser;
    if (user) {
      setLoading(true);
      const data = await getAuthorBlogs(user.uid);
      setBlogs(data);
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBlogs();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this blog post? This action cannot be undone.")) return;
    setDeletingId(id);
    try {
      await deleteBlogPost(id);
      setBlogs(prev => prev.filter(b => b.id !== id));
      if (showStatusModal) {
        showStatusModal("deleted", "Your article has been deleted successfully.");
      } else {
        alert("Post deleted successfully.");
      }
    } catch (err) {
      if (showStatusModal) {
        showStatusModal("failed", "Failed to delete post: " + err.message);
      } else {
        alert("Failed to delete post: " + err.message);
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-gray-400">
        <RefreshCw className="w-8 h-8 mb-4 animate-spin text-emerald-500" />
        <p className="font-semibold">Loading your articles...</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-xl text-gray-200">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-emerald-400" />
          Manage Your Published Posts
        </h3>
        <span className="text-xs text-gray-400">Total Articles: {blogs.length}</span>
      </div>

      {blogs.length === 0 ? (
        <div className="p-12 text-center text-gray-500 border border-dashed border-slate-850 rounded-xl bg-slate-900/10">
          <FileText className="w-12 h-12 mx-auto mb-3 text-slate-800" />
          <p className="text-sm font-semibold">No articles published yet.</p>
          <p className="text-xs text-gray-600 mt-1">Navigate to the Writer tab to draft your first post.</p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-800/80 rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-900/60 text-gray-400 font-bold border-b border-slate-800">
                <th className="p-4">Title</th>
                <th className="p-4">Category</th>
                <th className="p-4">Date</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {blogs.map(post => {
                const formattedDate = post.createdAt?.seconds 
                  ? new Date(post.createdAt.seconds * 1000).toLocaleDateString()
                  : new Date().toLocaleDateString();

                return (
                  <tr key={post.id} className="border-b border-slate-850 hover:bg-slate-900/20 transition-all">
                    <td className="p-4 font-bold text-white max-w-xs truncate">{post.title}</td>
                    <td className="p-4 text-gray-300">{post.category}</td>
                    <td className="p-4 text-gray-400 flex items-center gap-1.5 mt-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formattedDate}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        post.visibility === "Private" 
                          ? "bg-amber-500/10 text-amber-500 border border-amber-500/20" 
                          : "bg-emerald-500/10 text-emerald-400 border border-emerald-400/20"
                      }`}>
                        {post.visibility === "Private" ? "Draft / Private" : "Published"}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex gap-2 justify-center">
                        <button
                          onClick={() => onEditPost(post)}
                          className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-lg text-xs font-bold text-gray-300 hover:text-white transition cursor-pointer flex items-center gap-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          disabled={deletingId === post.id}
                          onClick={() => handleDelete(post.id)}
                          className="px-2.5 py-1.5 bg-red-950/20 hover:bg-red-900/20 border border-red-500/20 hover:border-red-500/40 rounded-lg text-xs font-bold text-red-400 transition cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
