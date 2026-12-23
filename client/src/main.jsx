import React, { createContext, useContext, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Link, useNavigate, useParams } from "react-router-dom";
import { BookOpen, PenLine, Search, MessageCircle, ArrowRight, LogOut, UserRound, Clock3, ChevronLeft, Send, Trash2, Edit3, Sparkles, Menu, X } from "lucide-react";
import axios from "axios";
import "./style.css";

const api = axios.create({ baseURL: "http://localhost:5000/api" });
api.interceptors.request.use(config => {
  const token = localStorage.getItem("ink_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
const AuthContext = createContext(null);
function AuthProvider({ children }) {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem("ink_user")); } catch { return null; } });
  const [token, setToken] = useState(() => localStorage.getItem("ink_token"));
  const login = data => { setUser(data.user); setToken(data.token); localStorage.setItem("ink_user", JSON.stringify(data.user)); localStorage.setItem("ink_token", data.token); };
  const logout = () => { setUser(null); setToken(null); localStorage.removeItem("ink_user"); localStorage.removeItem("ink_token"); };
  useEffect(() => { if (token) api.get("/auth/me").catch(logout); }, []);
  return <AuthContext.Provider value={{user,token,login,logout}}>{children}</AuthContext.Provider>;
}
const useAuth = () => useContext(AuthContext);
const date = value => new Date(value.replace(" ", "T") + (value.includes("Z") ? "" : "Z")).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
const excerpt = value => value.length > 155 ? value.slice(0,155).trim()+"…" : value;
function Header() {
 const {user,logout}=useAuth(); const [open,setOpen]=useState(false);
 return <header className="topbar"><div className="nav wrap"><Link to="/" className="brand"><span className="brand-mark"><BookOpen size={19}/></span><span>ink<span className="brand-amp">&</span>ideas</span></Link>
 <button className="mobile-toggle" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
 <nav className={open?"nav-links show":"nav-links"}><Link to="/" onClick={()=>setOpen(false)}>Discover</Link>{user&&<Link to="/write" className="write-nav" onClick={()=>setOpen(false)}><PenLine size={15}/> Write a story</Link>}
 {user?<><span className="nav-user"><span className="avatar">{user.name[0].toUpperCase()}</span>{user.name.split(" ")[0]}</span><button className="logout" onClick={()=>{logout();setOpen(false)}}><LogOut size={15}/> Sign out</button></>:<><Link to="/login">Sign in</Link><Link to="/register" className="nav-cta">Get started <ArrowRight size={15}/></Link></>}</nav></div></header>
}
function Shell({children}) { return <><Header/>{children}<footer><div className="wrap footer-inner"><Link to="/" className="brand"><span className="brand-mark"><BookOpen size={17}/></span>ink<span className="brand-amp">&</span>ideas</Link><span>A little space for big ideas. © 2026</span></div></footer></> }
function Notice({message,error}) { return message?<div className={error?"notice error":"notice"}>{message}</div>:null }
function Home() {
 const [posts,setPosts]=useState([]),[q,setQ]=useState(""),[loading,setLoading]=useState(true);
 const load=async()=>{setLoading(true);try{setPosts((await api.get("/posts",{params:{q}})).data.posts)}catch{setPosts([])}finally{setLoading(false)}};
 useEffect(()=>{const t=setTimeout(load,220);return()=>clearTimeout(t)},[q]);
 const {user}=useAuth();
 return <Shell><main><section className="hero"><div className="wrap hero-content"><div className="eyebrow"><Sparkles size={14}/> IDEAS WORTH SHARING</div><h1>Stories connect us.<br/><em>Ideas move us.</em></h1><p>A thoughtful corner of the internet for curious minds. Read, write, and join the conversation.</p><div className="hero-actions"><a href="#stories" className="primary-btn">Explore stories <ArrowRight size={17}/></a>{!user&&<Link to="/register" className="text-btn">Start writing <PenLine size={16}/></Link>}</div><div className="hero-note"><span className="note-line"></span> YOUR NEXT GOOD READ STARTS HERE</div></div><div className="hero-art"><div className="art-circle"></div><div className="art-card"><span className="art-small">THE ART OF</span><strong>Thinking<br/><i>deeply.</i></strong><span className="art-rule"></span><span className="art-author">NOTES ON CREATIVITY · 5 MIN READ</span></div><div className="art-dot dot-one"></div><div className="art-dot dot-two"></div></div></section>
 <section className="stories wrap" id="stories"><div className="section-heading"><div><div className="eyebrow muted">THE JOURNAL</div><h2>Fresh from the community<span>.</span></h2><p>Perspectives, experiences and ideas from people like you.</p></div><label className="searchbox"><Search size={17}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search stories..."/></label></div>
 {loading?<div className="empty">Gathering the latest stories…</div>:posts.length===0?<div className="empty"><BookOpen size={30}/><h3>No stories just yet</h3><p>{q?"Try another search.":"Be the first to share an idea with the community."}</p>{user&&<Link className="primary-btn" to="/write">Write the first story <ArrowRight size={16}/></Link>}</div>:<div className="post-grid">{posts.map((p,i)=><article className="post-card" key={p.id}><div className="card-top"><span className="category">{p.category||"General"}</span><span className="read-time"><Clock3 size={13}/> {Math.max(1,Math.ceil(p.content.split(/\s+/).length/200))} min read</span></div><Link to={`/post/${p.id}`} className="post-title">{p.title}</Link><p className="post-excerpt">{excerpt(p.content)}</p><div className="card-bottom"><div className="author"><span className={`avatar avatar-${i%4}`}>{p.author_name[0].toUpperCase()}</span><div><strong>{p.author_name}</strong><small>{date(p.created_at)}</small></div></div><Link to={`/post/${p.id}`} className="comment-link"><MessageCircle size={15}/> {p.comment_count} <ArrowRight size={15}/></Link></div></article>)}</div>}</section></main></Shell>
}
function AuthPage({mode}) {
 const {login,user}=useAuth(),nav=useNavigate();const [form,setForm]=useState({name:"",email:"",password:""}),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{if(user)nav("/")},[user]);
 const submit=async e=>{e.preventDefault();setError("");setBusy(true);try{const res=await api.post(`/auth/${mode}`,form);login(res.data);nav("/")}catch(err){setError(err.response?.data?.message||"Could not connect to the server. Make sure the backend is running.")}finally{setBusy(false)}};
 return <Shell><main className="auth-wrap"><div className="auth-panel"><div className="eyebrow"><Sparkles size={14}/> YOUR STORY BEGINS HERE</div><h1>{mode==="login"?"Welcome back.":"Find your voice."}</h1><p className="auth-sub">{mode==="login"?"Pick up where you left off. Your community is waiting.":"Create an account and share something worth reading."}</p><Notice message={error} error/><form onSubmit={submit} className="auth-form">{mode==="register"&&<label>Your name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Alex Morgan"/></label>}<label>Email address<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@example.com"/></label><label>Password<input required minLength="6" type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="At least 6 characters"/></label><button disabled={busy} className="primary-btn full">{busy?"Please wait…":mode==="login"?"Sign in":"Create account"} <ArrowRight size={17}/></button></form><div className="auth-switch">{mode==="login"?"New to Ink & Ideas?":"Already have an account?"} <Link to={mode==="login"?"/register":"/login"}>{mode==="login"?"Create an account":"Sign in"}</Link></div></div><div className="auth-aside"><div className="quote-mark">“</div><blockquote>There is no greater agony than bearing an untold story inside you.</blockquote><span>— MAYA ANGELOU</span><div className="aside-decoration"></div></div></main></Shell>
}
function WritePage() {
 const {user}=useAuth(),nav=useNavigate(),{id}=useParams(),editing=Boolean(id);
 const [form,setForm]=useState({title:"",category:"General",content:""}),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{if(editing)api.get(`/posts/${id}`).then(({data})=>{if(data.post.author_id!==user?.id){nav("/");return}setForm({title:data.post.title,category:data.post.category,content:data.post.content})}).catch(()=>nav("/"))},[id]);
 const submit=async e=>{e.preventDefault();setBusy(true);setError("");try{if(editing)await api.put(`/posts/${id}`,form);else await api.post("/posts",form);nav(editing?`/post/${id}`:"/")}catch(err){setError(err.response?.data?.message||"Could not save your story.")}finally{setBusy(false)}};
 return <Shell><main className="editor wrap"><Link to="/" className="back-link"><ChevronLeft size={16}/> Back to stories</Link><div className="editor-head"><div className="eyebrow muted">{editing?"REFINE YOUR WORDS":"THE WORLD IS LISTENING"}</div><h1>{editing?"Edit your story":"Write something meaningful."}</h1><p>Good stories start with a single thought. Take your time.</p></div><Notice message={error} error/><form onSubmit={submit} className="editor-form"><label>Story title<input required maxLength="140" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Give your story a title..."/></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{["General","Technology","Lifestyle","Travel","Creativity","Learning","Culture","Personal"].map(x=><option key={x}>{x}</option>)}</select></label><label>Your story<textarea required minLength="1" rows="14" value={form.content} onChange={e=>setForm({...form,content:e.target.value})} placeholder="Start writing here..."/></label><div className="editor-footer"><span>{form.content.trim()?form.content.trim().split(/\s+/).length:0} words</span><button disabled={busy} className="primary-btn">{busy?"Saving…":editing?"Save changes":"Publish story"} <ArrowRight size={16}/></button></div></form></main></Shell>
}
function PostPage() {
 const {id}=useParams(),{user}=useAuth(),nav=useNavigate();const [data,setData]=useState(null),[comment,setComment]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const load=()=>api.get(`/posts/${id}`).then(r=>setData(r.data)).catch(()=>setError("This story could not be found."));
 useEffect(()=>{load()},[id]);
 const addComment=async e=>{e.preventDefault();if(!user){nav("/login");return}setBusy(true);try{await api.post(`/posts/${id}/comments`,{content:comment});setComment("");load()}catch(err){setError(err.response?.data?.message||"Could not add comment.")}finally{setBusy(false)}};
 const removePost=async()=>{if(confirm("Delete this story permanently?")){await api.delete(`/posts/${id}`);nav("/")}};
 const removeComment=async cid=>{if(confirm("Delete this comment?")){await api.delete(`/comments/${cid}`);load()}};
 if(!data)return <Shell><div className="empty">{error||"Loading story…"}</div></Shell>;
 const {post,comments}=data,own=user?.id===post.author_id;
 return <Shell><main className="article-wrap"><Link to="/" className="back-link"><ChevronLeft size={16}/> All stories</Link><article className="article"><div className="eyebrow muted">{post.category.toUpperCase()} · A COMMUNITY STORY</div><h1>{post.title}</h1><div className="article-meta"><span className="avatar">{post.author_name[0].toUpperCase()}</span><strong>{post.author_name}</strong><span>·</span><span>{date(post.created_at)}</span><span>·</span><span>{Math.max(1,Math.ceil(post.content.split(/\s+/).length/200))} min read</span></div>{own&&<div className="owner-actions"><Link to={`/edit/${post.id}`}><Edit3 size={15}/> Edit story</Link><button onClick={removePost}><Trash2 size={15}/> Delete</button></div>}<div className="article-body">{post.content.split(/\n{2,}/).map((p,i)=><p key={i}>{p}</p>)}</div></article><section className="comments"><div className="comments-title"><div><div className="eyebrow muted">JOIN THE CONVERSATION</div><h2>Responses <span>({comments.length})</span></h2></div><MessageCircle size={23}/></div><form className="comment-form" onSubmit={addComment}><textarea rows="3" value={comment} onChange={e=>setComment(e.target.value)} placeholder={user?"Share your thoughts...":"Sign in to leave a response"} required/><div><span>Be kind. Keep it thoughtful.</span><button className="primary-btn" disabled={busy||!comment.trim()}>{busy?"Sending…":"Respond"} <Send size={15}/></button></div></form><Notice message={error} error/>{comments.length===0?<p className="no-comments">No responses yet. Start the conversation.</p>:<div className="comment-list">{comments.map(c=><div className="comment" key={c.id}><span className="avatar avatar-2">{c.author_name[0].toUpperCase()}</span><div className="comment-main"><div className="comment-head"><strong>{c.author_name}</strong><span>{date(c.created_at)}</span>{user?.id===c.user_id&&<button onClick={()=>removeComment(c.id)} aria-label="Delete comment"><Trash2 size={14}/></button>}</div><p>{c.content}</p></div></div>)}</div>}</section></main></Shell>
}
function Protected({children}){const {user}=useAuth();return user?children:<AuthRedirect/>}
function AuthRedirect(){const nav=useNavigate();useEffect(()=>nav("/login"),[]);return null}
function App(){return <AuthProvider><BrowserRouter><Routes><Route path="/" element={<Home/>}/><Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/register" element={<AuthPage mode="register"/>}/><Route path="/write" element={<Protected><WritePage/></Protected>}/><Route path="/edit/:id" element={<Protected><WritePage/></Protected>}/><Route path="/post/:id" element={<PostPage/>}/></Routes></BrowserRouter></AuthProvider>}
createRoot(document.getElementById("root")).render(<React.StrictMode><App/></React.StrictMode>);
