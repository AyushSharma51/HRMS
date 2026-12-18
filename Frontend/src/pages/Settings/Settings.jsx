import { Settings as SettingsIcon } from "lucide-react";
import "../../styles/module-pages.css";
import "./Settings.css";
export default function Settings() { return <section className="module-page"><div className="module-heading"><div><span className="eyebrow">PREFERENCES</span><h1>Settings</h1><p>Manage your workspace preferences.</p></div><span className="module-heading-meta"><SettingsIcon size={18}/>Application settings</span></div><section className="module-panel settings-panel"><h2>Appearance</h2><p>Use the theme switch in the top header to change between dark and light mode.</p><h2>Account</h2><p>Your profile and role are shown in the header. Contact your administrator to change account access.</p></section></section>; }
