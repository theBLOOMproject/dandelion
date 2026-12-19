import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { C, campaign } from '../data';
import { useApp, type Account, type AuthField } from '../state';
import { Icon } from './icons';

const USER_COLORS = [C.orange, C.orangeLight, C.green, C.teal, C.blue, C.pink, C.navy];

/** form → (zip outside the campaign area → outside) → (new email → verify) → done */
type Step = 'form' | 'outside' | 'verify';

const inArea = (zip: string) => campaign.zipPrefixes.some((p) => zip.startsWith(p));

function listPlaces(places: string[]) {
  return places.length < 2 ? places.join('') : `${places.slice(0, -1).join(', ')}, and ${places[places.length - 1]}`;
}

/**
 * Join / sign-in modal. Asks only for the fields the triggering action needs
 * (e.g. Follow → email; Share → email + zip), checks the zip is in the campaign's area,
 * then asks the person to confirm their email. Demo only: nothing is sent or stored.
 */
export function AuthModal() {
  const { auth, account, completeAuth, cancelAuth, userColor, setUserColor } = useApp();
  const nav = useNavigate();
  const [step, setStep] = useState<Step>('form');
  const [email, setEmail] = useState('');
  const [zip, setZip] = useState('');
  const [zipFocused, setZipFocused] = useState(false);
  const zipRef = useRef<HTMLInputElement>(null);
  const pending = useRef<Partial<Account>>({});

  useEffect(() => {
    if (!auth) return;
    setStep('form');
    setEmail('');
    setZip(account?.zip ?? '');
    const h = (e: KeyboardEvent) => e.key === 'Escape' && cancelAuth();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth]);

  if (!auth) return null;

  const fields: AuthField[] = auth.fields;
  const cycleColor = () => setUserColor(USER_COLORS[(USER_COLORS.indexOf(userColor) + 1) % USER_COLORS.length]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const data: Partial<Account> = {
      ...(fields.includes('email') ? { email: email.trim() } : {}),
      ...(fields.includes('zip') ? { zip: zip.trim() } : {}),
    };
    if (data.zip && !inArea(data.zip)) return setStep('outside');
    // Only a newly entered email needs confirming.
    if (data.email) {
      pending.current = data;
      return setStep('verify');
    }
    completeAuth(data);
  };

  const later = () => completeAuth(pending.current);

  const goHome = () => {
    cancelAuth();
    nav('/');
  };

  // Clicking outside: on the confirm step the account already exists, so carry on rather than lose it.
  const dismiss = () => (step === 'verify' ? later() : cancelAuth());

  return (
    <div className="modal-scrim auth-scrim" onClick={dismiss}>
      {step === 'form' && (
        <form className="modal auth-modal" role="dialog" aria-label={auth.title} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
          <button
            type="button"
            className="auth-sun"
            style={{ background: userColor }}
            onClick={cycleColor}
            aria-label="Change your color"
            title="Tap to change your color"
          />
          <h2 className="auth-title">{auth.title}</h2>
          <p className="auth-sub">{auth.sub}</p>

          <div className="auth-fields">
            {fields.includes('email') && (
              <label className="auth-field">
                <Icon name="mail" size={24} />
                <input
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  aria-label="Email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            )}
            {fields.includes('zip') && (
              <label className="auth-field">
                <Icon name="pin" size={24} />
                <input
                  ref={zipRef}
                  required
                  autoFocus={!fields.includes('email')}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  pattern="\d{5}"
                  maxLength={5}
                  aria-label="Zip code"
                  placeholder="Zip code"
                  title="5-digit zip code"
                  value={zip}
                  onFocus={() => setZipFocused(true)}
                  onBlur={() => setZipFocused(false)}
                  onChange={(e) => setZip(e.target.value.replace(/\D/g, ''))}
                />
                {zip.length === 5 && !zipFocused && (
                  <button type="button" className="auth-change" onClick={() => zipRef.current?.select()}>
                    Change
                  </button>
                )}
              </label>
            )}
          </div>

          <button type="submit" className="btn btn-navy auth-submit">{auth.cta ?? 'Continue'}</button>
        </form>
      )}

      {step === 'verify' && (
        <div className="modal auth-modal auth-note" role="dialog" aria-label="Confirm your email" onClick={(e) => e.stopPropagation()}>
          <span className="auth-flag" style={{ background: C.green }} aria-hidden />
          <h2 className="auth-title">Click the link in your email inbox.</h2>
          <p className="auth-sub">
            Confirming helps us keep Bloom <b>bot-free.</b> You can still continue, but your contributions won’t be seen
            by others until you do this.
          </p>
          <button className="auth-text-btn green" autoFocus onClick={later}>I’ll do it later.</button>
        </div>
      )}

      {step === 'outside' && (
        <div className="modal auth-modal auth-note" role="dialog" aria-label="Outside the campaign area" onClick={(e) => e.stopPropagation()}>
          <span className="auth-flag" style={{ background: 'var(--red)' }} aria-hidden />
          <h2 className="auth-title">You’re not where the action is happening.</h2>
          <p className="auth-sub">This campaign is for people living in {listPlaces(campaign.places)}.</p>
          <button className="btn btn-navy auth-home" onClick={goHome}>Go Home</button>
          <button className="auth-text-btn red" onClick={() => setStep('form')}>This isn’t correct.</button>
        </div>
      )}
    </div>
  );
}
