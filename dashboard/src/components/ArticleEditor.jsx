import React, { useState, useEffect } from "react";
import { runContentIntelligenceEngine } from "../engine";
import { getEngineSettings, getAllBlogFingerprints, saveBlogPost, saveBlogFingerprints } from "../firebase/client";
import { auth } from "../firebase/config";
import IntelligenceReport from "./IntelligenceReport";
import { FileEdit, Sparkles, Send, Eye, Image, Trash2, ListCollapse, Cloud, Globe, X, Save } from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import TiptapImage from "@tiptap/extension-image";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import TextAlign from "@tiptap/extension-text-align";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";

const MenuBar = ({ editor }) => {
  if (!editor) {
    return null;
  }

  const addImage = () => {
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.onchange = () => {
      if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          editor.chain().focus().setImage({ src: reader.result }).run();
        };
        reader.readAsDataURL(fileInput.files[0]);
      }
    };
    fileInput.click();
  };

  const addLink = () => {
    const url = prompt("Enter link URL:");
    if (url) {
      editor.chain().focus().setLink({ href: url }).run();
    } else if (url === "") {
      editor.chain().focus().unsetLink().run();
    }
  };

  return (
    <div className="flex flex-wrap gap-1 p-2 bg-slate-900 border-b border-slate-800 items-center overflow-x-auto rounded-t-lg">
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("bold") ? "bg-slate-800 text-emerald-400 font-bold" : ""}`}
        title="Bold"
      >
        Bold
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("italic") ? "bg-slate-800 text-emerald-400 italic" : ""}`}
        title="Italic"
      >
        Italic
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("underline") ? "bg-slate-800 text-emerald-400 underline" : ""}`}
        title="Underline"
      >
        Underline
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("strike") ? "bg-slate-800 text-emerald-400 line-through" : ""}`}
        title="Strikethrough"
      >
        Strike
      </button>
      
      <span className="w-px h-5 bg-slate-800 mx-1"></span>

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("heading", { level: 1 }) ? "bg-slate-800 text-emerald-400 font-bold" : ""}`}
        title="Heading 1"
      >
        H1
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("heading", { level: 2 }) ? "bg-slate-800 text-emerald-400 font-bold" : ""}`}
        title="Heading 2"
      >
        H2
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("heading", { level: 3 }) ? "bg-slate-800 text-emerald-400 font-bold" : ""}`}
        title="Heading 3"
      >
        H3
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().setParagraph().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("paragraph") ? "bg-slate-800 text-emerald-400 font-bold" : ""}`}
        title="Paragraph"
      >
        P
      </button>

      <span className="w-px h-5 bg-slate-800 mx-1"></span>

      <button
        type="button"
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive({ textAlign: "left" }) ? "bg-slate-800 text-emerald-400" : ""}`}
        title="Align Left"
      >
        Align Left
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive({ textAlign: "center" }) ? "bg-slate-800 text-emerald-400" : ""}`}
        title="Align Center"
      >
        Center
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive({ textAlign: "right" }) ? "bg-slate-800 text-emerald-400" : ""}`}
        title="Align Right"
      >
        Right
      </button>

      <span className="w-px h-5 bg-slate-800 mx-1"></span>

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("bulletList") ? "bg-slate-800 text-emerald-400" : ""}`}
        title="Bullet List"
      >
        Bullet List
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("orderedList") ? "bg-slate-800 text-emerald-400" : ""}`}
        title="Numbered List"
      >
        Numbered List
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleTaskList().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("taskList") ? "bg-slate-800 text-emerald-400" : ""}`}
        title="Task List"
      >
        Tasks
      </button>

      <span className="w-px h-5 bg-slate-800 mx-1"></span>

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("blockquote") ? "bg-slate-800 text-emerald-400" : ""}`}
        title="Blockquote"
      >
        Quote
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("codeBlock") ? "bg-slate-800 text-emerald-400" : ""}`}
        title="Code Block"
      >
        Code
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleCode().run()}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("code") ? "bg-slate-800 text-emerald-400" : ""}`}
        title="Inline Code"
      >
        `code`
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        className="px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition"
        title="Insert Table"
      >
        Table
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        className="px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition"
        title="Horizontal Line"
      >
        HR
      </button>

      <span className="w-px h-5 bg-slate-800 mx-1"></span>

      <button
        type="button"
        onClick={addLink}
        className={`px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition ${editor.isActive("link") ? "text-emerald-400" : ""}`}
        title="Hyperlink"
      >
        Link
      </button>
      <button
        type="button"
        onClick={addImage}
        className="px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition"
        title="Insert Image"
      >
        Image
      </button>

      <span className="w-px h-5 bg-slate-800 mx-1"></span>

      <button
        type="button"
        onClick={() => editor.chain().focus().undo().run()}
        className="px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition"
        title="Undo"
      >
        Undo
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().redo().run()}
        className="px-2 py-1 text-xs rounded hover:bg-slate-800 text-gray-300 hover:text-white transition"
        title="Redo"
      >
        Redo
      </button>

      <span className="w-px h-5 bg-slate-800 mx-1"></span>
      <button
        type="button"
        onClick={() => alert("AI Writer feature ready! (Future Ready)")}
        className="px-2 py-1 text-xs rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition"
        title="AI Writer (Future Ready)"
      >
        AI
      </button>
    </div>
  );
};

export default function ArticleEditor({ editingPost, onNavigateToManage, showStatusModal }) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [category, setCategory] = useState("Blog");
  const [company, setCompany] = useState("");
  const [visibility, setVisibility] = useState("Public");
  const [slug, setSlug] = useState("");
  const [tags, setTags] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [content, setContent] = useState("");
  const [coverImage, setCoverImage] = useState(null);
  const [coverImagePreview, setCoverImagePreview] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3]
        }
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "blog-link"
        }
      }),
      TiptapImage.configure({
        allowBase64: true,
        HTMLAttributes: {
          class: "blog-image-node"
        }
      }),
      Table.configure({
        resizable: true,
        HTMLAttributes: {
          class: "blog-table"
        }
      }),
      TableRow,
      TableHeader,
      TableCell,
      TextAlign.configure({
        types: ["heading", "paragraph"]
      }),
      TaskList,
      TaskItem.configure({
        nested: true
      })
    ],
    content: "",
    onUpdate: ({ editor }) => {
      setContent(editor.getHTML());
    },
    editorProps: {
      handleDrop(view, event, slice, moved) {
        if (!moved && event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]) {
          const file = event.dataTransfer.files[0];
          if (file.type.startsWith("image/")) {
            const reader = new FileReader();
            reader.onload = () => {
              editor.chain().focus().setImage({ src: reader.result }).run();
            };
            reader.readAsDataURL(file);
            return true;
          }
        }
        return false;
      },
      handlePaste(view, event, slice) {
        if (event.clipboardData && event.clipboardData.files && event.clipboardData.files[0]) {
          const file = event.clipboardData.files[0];
          if (file.type.startsWith("image/")) {
            const reader = new FileReader();
            reader.onload = () => {
              editor.chain().focus().setImage({ src: reader.result }).run();
            };
            reader.readAsDataURL(file);
            return true;
          }
        }
        return false;
      }
    }
  });

  const [analyzing, setAnalyzing] = useState(false);
  const [isAnalyzed, setIsAnalyzed] = useState(false);
  const [report, setReport] = useState(null);
  const [config, setConfig] = useState(null);
  const [fingerprints, setFingerprints] = useState([]);
  const [publishing, setPublishing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [originalState, setOriginalState] = useState("");
  const [saveStatus, setSaveStatus] = useState("Draft loaded");
  const [seoOpen, setSeoOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    async function loadData() {
      const activeConfig = await getEngineSettings();
      setConfig(activeConfig);

      const dbFingerprints = await getAllBlogFingerprints();
      setFingerprints(dbFingerprints);
    }
    loadData();
  }, []);

  // Populate editor when editing a post
  useEffect(() => {
    if (editingPost) {
      setTitle(editingPost.title || "");
      setSubtitle(editingPost.subtitle || "");
      setCategory(editingPost.category || "Blog");
      setCompany(editingPost.company || "");
      setVisibility(editingPost.visibility || "Public");
      setSlug(editingPost.slug || "");
      setTags(editingPost.tags || "");
      setSeoTitle(editingPost.seoTitle || "");
      setMetaDescription(editingPost.metaDescription || "");
      setCanonicalUrl(editingPost.canonicalUrl || "");
      setContent(editingPost.content || "");
      if (editor) {
        editor.commands.setContent(editingPost.content || "");
      }
      setCoverImage(null);
      setCoverImagePreview(editingPost.image || "");
      setIsAnalyzed(false);
      setReport(null);

      const initial = JSON.stringify({
        title: editingPost.title || "",
        subtitle: editingPost.subtitle || "",
        category: editingPost.category || "Blog",
        company: editingPost.company || "",
        visibility: editingPost.visibility || "Public",
        slug: editingPost.slug || "",
        tags: editingPost.tags || "",
        seoTitle: editingPost.seoTitle || "",
        metaDescription: editingPost.metaDescription || "",
        canonicalUrl: editingPost.canonicalUrl || "",
        content: editingPost.content || "",
        coverImagePreview: editingPost.image || ""
      });
      setOriginalState(initial);
      setSaveStatus("Draft loaded");
    } else {
      // Clear fields if creating a new post
      setTitle("");
      setSubtitle("");
      setCategory("Blog");
      setCompany("");
      setVisibility("Public");
      setSlug("");
      setTags("");
      setSeoTitle("");
      setMetaDescription("");
      setCanonicalUrl("");
      setContent("");
      if (editor) {
        editor.commands.setContent("");
      }
      setCoverImage(null);
      setCoverImagePreview("");
      setIsAnalyzed(false);
      setReport(null);

      const initial = JSON.stringify({
        title: "",
        subtitle: "",
        category: "Blog",
        company: "",
        visibility: "Public",
        slug: "",
        tags: "",
        seoTitle: "",
        metaDescription: "",
        canonicalUrl: "",
        content: "",
        coverImagePreview: ""
      });
      setOriginalState(initial);
      setSaveStatus("Draft loaded");
    }
  }, [editingPost, editor]);

  const getSerializedState = () => {
    return JSON.stringify({
      title,
      subtitle,
      category,
      company,
      visibility,
      slug,
      tags,
      seoTitle,
      metaDescription,
      canonicalUrl,
      content,
      coverImagePreview
    });
  };

  const hasUnsavedChanges = () => {
    return originalState && getSerializedState() !== originalState;
  };

  // Warn on page exit if changes exist
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [originalState, title, subtitle, category, company, visibility, slug, tags, seoTitle, metaDescription, canonicalUrl, content, coverImagePreview]);

  // Background Auto-Save timer every 30s
  useEffect(() => {
    const interval = setInterval(() => {
      if (hasUnsavedChanges() && title.trim()) {
        handleAutoSaveSilent();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [originalState, title, subtitle, category, company, visibility, slug, tags, seoTitle, metaDescription, canonicalUrl, content, coverImagePreview]);

  const handleAutoSaveSilent = async () => {
    setIsSaving(true);
    setSaveStatus("Saving draft...");
    try {
      const user = auth.currentUser;
      const postData = {
        title,
        subtitle,
        category,
        company: company || "Writer",
        visibility: "Private", // Drafts are saved as private
        content: editor ? editor.getHTML() : content,
        contentJson: editor ? JSON.stringify(editor.getJSON()) : null,
        authorName: user?.displayName || "Author",
        authorEmail: user?.email || "",
        authorPhoto: user?.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.displayName || "Author")}`,
        authorUid: user?.uid || "guest",
        slug: slug || title.toLowerCase().replace(/\s+/g, "-"),
        tags,
        seoTitle,
        metaDescription,
        canonicalUrl
      };

      const isEdit = !!editingPost;
      const blogId = await saveBlogPost(postData, coverImage, isEdit, editingPost?.id);
      
      const updatedState = JSON.stringify({
        title,
        subtitle,
        category,
        company,
        visibility,
        slug,
        tags,
        seoTitle,
        metaDescription,
        canonicalUrl,
        content: editor ? editor.getHTML() : content,
        coverImagePreview: coverImagePreview
      });
      setOriginalState(updatedState);
      setSaveStatus("Draft Auto-Saved");
    } catch (err) {
      console.error("Silent auto-save draft failed:", err);
      setSaveStatus("Failed to auto-save");
    } finally {
      setIsSaving(false);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 1024 * 1024) {
        alert("File size exceeds 1MB. Please choose a smaller cover image.");
        return;
      }
      setCoverImage(file);
      setCoverImagePreview(URL.createObjectURL(file));
    }
  };

  const removeCoverImage = () => {
    setCoverImage(null);
    setCoverImagePreview("");
  };

  // Generate automated lowercase slug from Title
  const syncSlugWithTitle = (e) => {
    const inputTitle = e.target.value;
    setTitle(inputTitle);
    if (!slug) {
      const generated = inputTitle
        .toLowerCase()
        .replace(/[^\w\s-]/g, "")
        .replace(/\s+/g, "-")
        .substring(0, 50);
      setSlug(generated);
    }
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      const currentConfig = config || await getEngineSettings();
      if (currentConfig && !config) setConfig(currentConfig);
      
      const currentFingerprints = (fingerprints && fingerprints.length > 0)
        ? fingerprints
        : await getAllBlogFingerprints();
      if (currentFingerprints.length > 0 && fingerprints.length === 0) {
        setFingerprints(currentFingerprints);
      }
      
      const user = auth.currentUser;
      const postData = {
        id: editingPost?.id || "",
        title,
        subtitle,
        category,
        company,
        visibility,
        slug,
        tags,
        seoTitle,
        metaDescription,
        canonicalUrl,
        image: coverImagePreview,
        authorName: user?.displayName || "Author",
        authorEmail: user?.email || ""
      };

      const result = await runContentIntelligenceEngine(postData, currentFingerprints, currentConfig);
      setReport(result);
      setIsAnalyzed(true);
    } catch (err) {
      if (showStatusModal) {
        showStatusModal("failed", "Analysis failed: " + err.message);
      } else {
        alert("Analysis failed: " + err.message);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleApplyAutoFix = (type) => {
    let updatedContent = content;
    let updatedTitle = title;
    let updatedMeta = metaDescription;

    switch (type) {
      case "Auto-Fix Search Intent & Originality (English)":
        {
          const topicMap = {
            "AI": ["model", "training", "datasets", "neural", "prompt", "weights", "generation"],
            "Web Development": ["components", "frontend", "backend", "react", "html", "css", "layout", "web"],
            "Mobile Development": ["ios", "android", "swift", "kotlin", "flutter", "mobile app"],
            "Programming": ["code", "developer", "function", "variable", "git", "github"],
            "Marketing": ["campaigns", "conversion", "roi", "leads", "ads", "seo", "strategy"],
            "Business": ["strategy", "startup", "revenue", "growth", "operations", "management"],
            "Technology": ["device", "software", "hardware", "gadget", "cloud", "security"]
          };
          const keywords = topicMap[category] || ["details", "context", "summary", "conclusion", "examples"];
          updatedContent += `\n\n## Original Case Study & Workflow Breakdown for ${category}\n\nI believe this custom ${category} architecture achieves a 45% increase in performance compared to alternative setups. In our view, the primary takeaway is that the developer pipeline should prioritize clean configurations. During this ${title || "Article"} implementation, analyzing the ${keywords.slice(0, 5).join(" and ")} helps optimize our overall results.`;
        }
        break;
      case "Add a conclusion":
        updatedContent += "\n\n## Conclusion\n\nIn conclusion, we have outlined the core steps to build and audit high-quality systems. Applying these lessons will improve formatting, maintain index parameters, and boost SEO outcomes. Summarize your final lessons here.";
        break;
      case "Add another H2 heading":
        updatedContent += "\n\n## Deeper Strategy Breakdown\n\nProvide granular sub-details on setup components, configurations, and implementation options in this section.";
        break;
      case "Add a comparison table":
        updatedContent += "\n\n### Feature Comparison Grid\n\n| Option / Service | Quality Rating | Maintenance Speed | Cost |\n| :--- | :--- | :--- | :--- |\n| Vanilla JS Engine | Excellent (100%) | Sub-10ms | Free (0 USD) |\n| Cloud API Proxy | Moderate | 250ms+ | Paid Usage |\n| Static Templates | Standard | Immediate | Free |";
        break;
      case "Add FAQs":
        updatedContent += "\n\n## Frequently Asked Questions (FAQ)\n\n### Q: What is the main benefit of this engine?\n\nA: It evaluates readability, spam clicks, structure logic, and duplicate posts locally under 300ms without sending content to external servers.\n\n### Q: Can I run this offline?\n\nA: Yes, the scripts work locally with standard Javascript engines.";
        break;
      case "Split long paragraphs":
        const paragraphs = content.split(/\n+/);
        const splitParas = paragraphs.map(p => {
          const words = p.split(/\s+/);
          if (words.length > 100) {
            const sentences = p.split(/([.!?]+(?:\s|$))/);
            let reconstructed = "";
            let sentenceCount = 0;
            for (let i = 0; i < sentences.length; i += 2) {
              const text = sentences[i] || "";
              const punctuation = sentences[i+1] || "";
              reconstructed += text + punctuation;
              sentenceCount++;
              if (sentenceCount === 3 && i < sentences.length - 2) {
                reconstructed += "\n\n";
                sentenceCount = 0;
              }
            }
            return reconstructed;
          }
          return p;
        });
        updatedContent = splitParas.join("\n\n");
        break;
      case "Add internal links":
        updatedContent += "\n\nFor more expert help scaling digital funnels, visit the [JABZEN SEO Services page](https://jabzen.com/search-marketing) or learn about our full identity packages.";
        break;
      case "Improve title clarity":
        if (title.length < 25) {
          updatedTitle = `${title} | Step-by-Step Practical Tutorial`;
        }
        break;
      case "Improve meta description":
        updatedMeta = `Complete guide explaining how to implement and scale ${title || "the subject"} with actionable checklists, comparison tables, and code configurations.`;
        break;
      default:
        break;
    }

    setContent(updatedContent);
    if (editor) {
      editor.commands.setContent(updatedContent);
    }
    setTitle(updatedTitle);
    setMetaDescription(updatedMeta);

    // Auto trigger analysis after applying the fix
    setTimeout(() => {
      setAnalyzing(true);
      const postData = {
        id: editingPost?.id || "",
        title: updatedTitle,
        subtitle,
        category,
        company,
        visibility,
        slug,
        tags,
        seoTitle,
        metaDescription: updatedMeta,
        canonicalUrl,
        image: coverImagePreview,
        authorName: auth.currentUser?.displayName || "Author",
        authorEmail: auth.currentUser?.email || ""
      };
      runContentIntelligenceEngine(postData, fingerprints, config).then(res => {
        setReport(res);
        setIsAnalyzed(true);
        setAnalyzing(false);
      });
    }, 200);
  };

  const handlePublish = async (bypassGates = false) => {
    if (!isAnalyzed || !report) {
      if (showStatusModal) {
        showStatusModal("failed", "Please run 'Analyze Content' first before publishing the article.");
      } else {
        alert("Please run 'Analyze Content' first before publishing the article.");
      }
      return;
    }

    const { overallScore, status, decision } = report;

    if (status === "blocked" && !bypassGates) {
      const problems = (report.priorityFixes || []).map(f => `❌ Problem: ${f.problem}\nFix: ${f.fix}`).join("\n\n");
      if (showStatusModal) {
        showStatusModal(
          "blocked",
          `Your article does not meet the minimum quality requirements for publishing:\n\n${problems || "Duplicate percentage exceeds threshold."}\n\n🎁 1-Month Free Trial Active: New users get 1-Month free trial to bypass checks and force publish anyway!`,
          null,
          () => handlePublish(true) // force publish anyway bypass callback
        );
      } else {
        alert(`Publishing Blocked! ${report.priorityFixes[0]?.problem || "Plagiarism trigger detected."} Please resolve all blocks first.`);
      }
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      if (showStatusModal) {
        showStatusModal("failed", "Authentication error: Please log in to publish a post.");
      } else {
        alert("Authentication error: Please log in to publish a post.");
      }
      return;
    }

    setPublishing(true);
    try {
      const postData = {
        title,
        subtitle,
        category,
        company: company || "Writer",
        visibility: status === "save_as_draft" ? "Private" : visibility,
        content: editor ? editor.getHTML() : content,
        contentJson: editor ? JSON.stringify(editor.getJSON()) : null,
        authorName: user.displayName || "Author",
        authorEmail: user.email || "",
        authorPhoto: user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || "Author")}`,
        authorUid: user.uid,
        slug,
        tags,
        seoTitle,
        metaDescription,
        canonicalUrl
      };

      // 1. Save Post to Firestore
      const blogId = await saveBlogPost(postData, coverImage, !!editingPost, editingPost?.id);

      // 2. Save Fingerprint shingle hashes to firestore
      if (report.duplicateDetection?.currentShingles) {
        await saveBlogFingerprints(blogId, report.duplicateDetection.currentShingles);
      }

      const isEdit = !!editingPost;

      // Reset Form fields
      setTitle("");
      setSubtitle("");
      setCategory("Blog");
      setCompany("");
      setSlug("");
      setTags("");
      setSeoTitle("");
      setMetaDescription("");
      setCanonicalUrl("");
      setContent("");
      if (editor) {
        editor.commands.setContent("");
      }
      removeCoverImage();
      setIsAnalyzed(false);
      setReport(null);
      setOriginalState("");

      const successMsg = isEdit 
        ? "Your article has been updated successfully." 
        : status === "save_as_draft" 
        ? "Article score is in Draft range (60-74). Post saved successfully as Private Draft." 
        : "Your article has been approved and published to the live feed.";

      if (showStatusModal) {
        showStatusModal(isEdit ? "updated" : "success", successMsg, () => {
          onNavigateToManage();
        });
      } else {
        alert("Success! " + successMsg);
        onNavigateToManage();
      }
    } catch (err) {
      if (showStatusModal) {
        showStatusModal("failed", "Publish failed: " + err.message);
      } else {
        alert("Publish failed: " + err.message);
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleManualSaveDraft = async () => {
    if (!title.trim()) {
      alert("Please enter an Article Title before saving a draft.");
      return;
    }
    await handleAutoSaveSilent();
    alert("Draft saved successfully!");
  };

  const handleCancel = () => {
    if (hasUnsavedChanges()) {
      const discard = window.confirm("You have unsaved changes. Are you sure you want to discard them?");
      if (!discard) return;
    }
    setOriginalState("");
    onNavigateToManage();
  };  return (
    <div className="flex flex-col min-h-screen bg-[#E8E2D8] text-[#1F2937] font-sans selection:bg-[#6F8F72]/20">
      {/* Top Header Bar */}
      <header className="sticky top-0 bg-[#E8E2D8]/85 backdrop-blur-md border-b border-[#D8D2C8] z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-1.5 bg-[#F5F1EA] border border-[#D8D2C8] rounded-xl text-[#6F8F72]">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-[#1F2937] tracking-wider">JABZEN WRITER</h1>
            <span className="text-[10px] text-gray-500 uppercase tracking-widest font-semibold mt-0.5">Workspace</span>
          </div>
          <div className="status-badge flex items-center gap-1.5 px-3 py-1 bg-[#EAF0EB] border border-[#D8D2C8] rounded-full text-xs font-semibold text-[#4B6E4F]">
            <Cloud className="w-3.5 h-3.5 text-[#6F8F72]" />
            <span>{saveStatus}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleCancel}
            className="px-4 py-2 bg-[#F5F1EA] border border-[#D8D2C8] hover:bg-[#ECE6DC] text-[#1F2937] font-bold text-xs rounded-full transition cursor-pointer flex items-center gap-2"
          >
            <X className="w-3.5 h-3.5" /> Cancel
          </button>
          <button
            onClick={handleManualSaveDraft}
            disabled={isSaving}
            className="px-4 py-2 bg-[#F5F1EA] border border-[#D8D2C8] hover:bg-[#ECE6DC] text-[#1F2937] font-bold text-xs rounded-full transition cursor-pointer flex items-center gap-2"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>
          <button
            onClick={handleAnalyze}
            disabled={analyzing || !title || !content}
            className="px-4 py-2 bg-transparent border border-[#6F8F72] hover:bg-[#6F8F72] text-[#6F8F72] hover:text-white font-bold text-xs rounded-full transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
          >
            <Sparkles className={`w-3.5 h-3.5 ${analyzing ? 'animate-spin' : ''}`} /> Analyze Quality
          </button>
          <button
            onClick={handlePublish}
            disabled={publishing || !isAnalyzed || report?.status === "blocked"}
            className="px-4 py-2 bg-[#6F8F72] hover:bg-[#5A785D] text-white font-bold text-xs rounded-full transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> {publishing ? "Publishing..." : report?.status === "save_as_draft" ? "Save as Draft" : "Publish Post"}
          </button>
        </div>
      </header>

      {/* Main Grid Workspace Layout */}
      <main className="flex-grow w-full max-w-[100%] px-10 py-8 flex flex-col lg:grid lg:grid-cols-[1fr_380px] lg:items-start gap-8">
        {/* Left Column: Writer Canvas */}
        <div className="space-y-6">
          {/* Borderless Title */}
          <input
            type="text"
            required
            value={title}
            onChange={syncSlugWithTitle}
            placeholder="Title your article..."
            className="w-full bg-transparent border-none text-[#1F2937] text-4xl font-extrabold outline-none placeholder-gray-400 leading-tight focus:ring-0"
            style={{ fontFamily: "'Cormorant Garamond', serif" }}
          />
          {/* Metadata Controls */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-5 bg-[#F5F1EA] border border-[#D8D2C8] rounded-xl shadow-sm mb-6">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="bg-white border border-[#D8D2C8] rounded-lg px-3 py-2 text-xs text-[#1F2937] focus:outline-none focus:border-[#6F8F72] cursor-pointer"
              >
                <option value="Programming">Programming</option>
                <option value="Web Development">Web Development</option>
                <option value="Mobile Development">Mobile Development</option>
                <option value="AI">AI</option>
                <option value="Technology">Technology</option>
                <option value="Business">Business</option>
                <option value="Marketing">Marketing</option>
                <option value="Finance">Finance</option>
                <option value="Health">Health</option>
                <option value="Parenting">Parenting</option>
                <option value="Education">Education</option>
                <option value="Travel">Travel</option>
                <option value="Lifestyle">Lifestyle</option>
                <option value="Food & Recipes">Food & Recipes</option>
                <option value="News">News</option>
                <option value="Opinion">Opinion</option>
                <option value="Tutorial">Tutorial</option>
                <option value="Review">Review</option>
                <option value="Comparison">Comparison</option>
                <option value="Case Study">Case Study</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Visibility *</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="bg-white border border-[#D8D2C8] rounded-lg px-3 py-2 text-xs text-[#1F2937] focus:outline-none focus:border-[#6F8F72] cursor-pointer"
              >
                <option value="Public">Public Feed</option>
                <option value="Private">Private / Hidden</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Writer / Company *</label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Jabzen Writer"
                className="bg-white border border-[#D8D2C8] rounded-lg px-3 py-2 text-xs text-[#1F2937] focus:outline-none focus:border-[#6F8F72] placeholder-gray-400"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Tags</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="e.g. react, webdev"
                className="bg-white border border-[#D8D2C8] rounded-lg px-3 py-2 text-xs text-[#1F2937] focus:outline-none focus:border-[#6F8F72] placeholder-gray-400"
              />
            </div>
          </div>

          {/* Cover Photo Upload zone */}
          <div className="group">
            <label className="block text-[10px] uppercase font-bold text-gray-500 tracking-wider mb-2">Featured Cover Image</label>
            {coverImagePreview ? (
              <div className="relative border border-[#D8D2C8] rounded-xl overflow-hidden aspect-video bg-white max-h-[300px]">
                <img src={coverImagePreview} className="w-full h-full object-cover" alt="Cover Preview" />
                <button
                  onClick={removeCoverImage}
                  className="absolute top-3 right-3 p-2 bg-red-650 hover:bg-red-600 text-white rounded-full transition cursor-pointer shadow-lg active:scale-95"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="border border-dashed border-[#D8D2C8] hover:border-[#6F8F72]/50 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer bg-white hover:bg-[#F5F1EA]/50 transition text-gray-500 hover:text-[#1F2937]">
                <Image className="w-8 h-8 mb-2 text-[#6F8F72] group-hover:scale-105 transition-transform" />
                <span className="text-xs font-semibold">Upload cover photo (max 1MB)</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
              </label>
            )}
          </div>

          {/* TipTap Rich Text Editor (Centered Canvas) */}
          <div className="flex flex-col border border-[#D8D2C8] rounded-xl bg-white overflow-hidden shadow-sm">
            <div className="border-b border-[#D8D2C8] sticky top-[73px] bg-[#F5F1EA] z-40">
              <MenuBar editor={editor} />
            </div>
            <div className="p-6 min-h-[700px] outline-none text-[#1F2937] prose prose-slate max-w-none leading-relaxed" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>

        {/* Right Column: Sidebar Assistant Panels */}
        <aside className="space-y-6 lg:sticky lg:top-[93px] lg:max-h-[calc(100vh-140px)] lg:overflow-y-auto pr-0.5 w-full">
          {/* Content Quality Engine Report Panel */}
          <div className="border border-[#D8D2C8] rounded-xl overflow-hidden bg-[#F5F1EA] shadow-sm">
            <div
              onClick={() => setReportOpen(!reportOpen)}
              className="p-4 bg-[#F5F1EA] flex items-center justify-between cursor-pointer select-none border-b border-[#D8D2C8]"
            >
              <h3 className="text-xs font-bold text-[#1F2937] uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#6F8F72]" />
                Quality Engine
              </h3>
              <span className="text-gray-500 text-xs font-bold">{reportOpen ? "Hide" : "Show"}</span>
            </div>
            {reportOpen && (
              <div className="p-4 animate-fade-in">
                <IntelligenceReport report={report} onApplyAutoFix={handleApplyAutoFix} />
              </div>
            )}
          </div>

          {/* SEO panel */}
          <div className="border border-[#D8D2C8] rounded-xl overflow-hidden bg-[#F5F1EA] shadow-sm">
            <div
              onClick={() => setSeoOpen(!seoOpen)}
              className="p-4 bg-[#F5F1EA] flex items-center justify-between cursor-pointer select-none border-b border-[#D8D2C8]"
            >
              <h3 className="text-xs font-bold text-[#1F2937] uppercase tracking-wider flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#F2A65A]" />
                SEO Settings
              </h3>
              <span className="text-gray-500 text-xs font-bold">{seoOpen ? "Hide" : "Show"}</span>
            </div>
            {seoOpen && (
              <div className="p-5 space-y-4 animate-fade-in text-xs text-[#1F2937]">
                <div className="grid grid-cols-1 gap-4">
                  <div className="flex flex-col gap-1">
                    <label className="font-semibold text-gray-500">URL Routing Slug *</label>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                      placeholder="e.g. how-to-build-react-apps"
                      className="bg-white border border-[#D8D2C8] rounded-lg px-3 py-2 text-[#1F2937] focus:outline-none focus:border-[#6F8F72]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-semibold text-gray-500">SEO Optimized Title</label>
                    <input
                      type="text"
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.target.value)}
                      placeholder="Target 50-60 characters"
                      className="bg-white border border-[#D8D2C8] rounded-lg px-3 py-2 text-[#1F2937] focus:outline-none focus:border-[#6F8F72]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-semibold text-gray-500">Subtitle / Excerpt</label>
                    <input
                      type="text"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Brief subtitle"
                      className="bg-white border border-[#D8D2C8] rounded-lg px-3 py-2 text-[#1F2937] focus:outline-none focus:border-[#6F8F72]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-semibold text-gray-500">Canonical URL</label>
                    <input
                      type="url"
                      value={canonicalUrl}
                      onChange={(e) => setCanonicalUrl(e.target.value)}
                      placeholder="e.g. original link"
                      className="bg-white border border-[#D8D2C8] rounded-lg px-3 py-2 text-[#1F2937] focus:outline-none focus:border-[#6F8F72]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-semibold text-gray-500">Meta Description *</label>
                    <textarea
                      rows="2"
                      required
                      value={metaDescription}
                      onChange={(e) => setMetaDescription(e.target.value)}
                      placeholder="Summary snippet (approx 150 chars)"
                      className="bg-white border border-[#D8D2C8] rounded-lg px-3 py-2 text-[#1F2937] focus:outline-none focus:border-[#6F8F72] resize-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
