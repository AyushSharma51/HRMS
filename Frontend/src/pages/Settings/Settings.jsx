import { useNavigate } from "react-router-dom";
import { Lamp, UserRound } from "lucide-react";

import { PageHead } from "../../components/UI/UI";
import { ICON } from "../../utils/icons";
import "./Settings.css";

export default function Settings() {
  const navigate = useNavigate();

  return (
    <>
      <PageHead title="Settings" crumb="Settings" onHome={() => navigate("/")} />
      <section className="card settings-panel">
        <div className="settings-row">
          <span className="symbol">
            <Lamp {...ICON} size={18} />
          </span>
          <div>
            <h2>Appearance</h2>
            <p>Use the lamp switch at the bottom of the sidebar to change between light and dark mode.</p>
          </div>
        </div>
        <div className="settings-row">
          <span className="symbol tone1">
            <UserRound {...ICON} size={18} />
          </span>
          <div>
            <h2>Account</h2>
            <p>Your profile and role are shown in the header and on My profile. Contact your administrator to change account access.</p>
          </div>
        </div>
      </section>
    </>
  );
}
