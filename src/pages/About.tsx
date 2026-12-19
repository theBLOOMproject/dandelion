import { C, campaign, hosts } from '../data';
import { Avatar, Hero } from '../components/ui';

export function About() {
  return (
    <>
      <Hero
        title="About this campaign"
        sub={<p className="hero-sub">Who’s hosting this conversation, and what it’s for.</p>}
      />
      <div className="page page-prose">
        <h2 className="h2">Your Hosts</h2>
        <div className="host-row">
          {hosts.map((h) => (
            <span key={h.name} className="host">
              <Avatar color={C.orange} size={26} /> {h.name}
            </span>
          ))}
        </div>

        <h2 className="h2">What is this campaign about?</h2>
        <p className="body">{campaign.about}</p>
        {campaign.aboutMore.map((p) => <p className="body" key={p}>{p}</p>)}

      </div>
    </>
  );
}
