
import Link from "next/link";
import { AccountMenu } from "@/components/auth/account-menu";

export default function ContactPage() {
  const phone = "+91XXXXXXXXXX";
  const whatsapp = "91XXXXXXXXXX";
  const email = "officialpokhars@gmail.com";

  return (
    <main className="contact-page">
      <header className="site-header contact-header">
        <Link className="brand" href="/" aria-label="POKHAR'S home">
          <span className="brand-mark">P</span>
          <span className="brand-word">POKHAR’S</span>
          <span className="brand-sub">MAKHANA WITH A MOOD</span>
        </Link>

        <nav className="main-nav">
          <Link href="/#flavours">Flavours</Link>
          <Link href="/our-story">Our Story</Link>
          <Link href="/contact">Contact</Link>
        </nav>

        <AccountMenu />

        <Link href="/#top" className="cart-trigger">
          <span>Your Bag</span>
        </Link>
      </header>

      <section className="contact-main">
        <div className="contact-visual">
          <div className="contact-heading">
            <span>Get in touch</span>
            <h1>Contact us</h1>
            <p>
              Questions about an order, a gift or our makhana?
              We would love to hear from you.
            </p>
          </div>

          <img
            src="/images/mithila-contact-telephone.png"
            alt="Mithila art inspired traditional telephone"
          />
        </div>

        <div className="contact-cards">
          <article className="contact-card">
            <span className="contact-icon"><img src="/images/social-icons/email.png" alt="" /></span>
            <h2>Email</h2>
            <strong>{email}</strong>
            <p>Write to us anytime. We will be happy to help.</p>
            <a href={`mailto:${email}`}>Send an email ↗</a>
          </article>

          <article className="contact-card">
            <span className="contact-icon"><img src="/images/social-icons/user%20(1).png" alt="" /></span>
            <h2>Call us</h2>
            <strong>{phone}</strong>
            <p>Speak with us about orders and enquiries.</p>
            <a href={`tel:${phone}`}>Call now ↗</a>
          </article>

          <article className="contact-card">
            <span className="contact-icon"><img src="/images/social-icons/whatsapp.png" alt="" /></span>
            <h2>WhatsApp</h2>
            <p>Need help with an order? Message us directly.</p>
            <a
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noreferrer"
            >
              Chat on WhatsApp ↗
            </a>
          </article>

          <article className="contact-card">
            <span className="contact-icon"><img src="/images/social-icons/information-button.png" alt="" /></span>
            <h2>Business enquiries</h2>
            <p>Interested in retail, distribution or collaboration?</p>
            <a href={`mailto:${email}?subject=Business%20Enquiry`}>
              Get in touch ↗
            </a>
          </article>
        </div>
      </section>

      
<div className="mithila-border-divider" aria-hidden="true" />

<footer className="site-footer" id="footer">
  <section className="footer-newsletter" aria-label="POKHAR’S newsletter">
    <div>
      <p className="footer-kicker">A LITTLE NOTE FROM BIHAR</p>
      <h2>
        Good things,<br />
        <span>straight to your inbox.</span>
      </h2>
      <p>New flavours, fresh batches and little stories from our side of the map.</p>
    </div>

    <form
      className="footer-subscribe"
      action="mailto:officialpokhars@gmail.com"
      method="post"
      encType="text/plain"
    >
      <label htmlFor="contact-footer-email">YOUR EMAIL ADDRESS</label>
      <div>
        <input
          id="contact-footer-email"
          type="email"
          name="email"
          placeholder="you@example.com"
          required
        />
        <button type="submit">SAY HELLO ↗</button>
      </div>
      <small>We’ll only use your email to reply to your note.</small>
    </form>
  </section>

  <div className="footer-main">
    <div className="footer-brand-column">
      <Link className="footer-logo-link" href="/" aria-label="POKHAR’S home">
        <img
          className="footer-logo-image"
          src="/images/Pokhar%E2%80%99s%20Logo%20with%20Swoosh.png"
          alt="POKHAR’S logo"
        />
      </Link>

      <p>Rooted in Bihar. Made for your snack break.</p>

      <div className="footer-socials">
        <a href="https://www.instagram.com/" target="_blank" rel="noreferrer">
          Instagram
        </a>
        <a href="https://www.youtube.com/" target="_blank" rel="noreferrer">
          YouTube
        </a>
      </div>
    </div>

    <div className="footer-links">
      <div>
        <strong>THE GOOD STUFF</strong>
        <Link href="/#flavours">Shop all flavours</Link>
        <Link href="/our-story">Our story</Link>
        <Link href="/#heritage">Mithila roots</Link>
        <Link href="/#combo-builder">Build a combo</Link>
      </div>

      <div>
        <strong>NEED A HAND?</strong>
        <Link href="/shipping-policy">Shipping &amp; delivery</Link>
        <Link href="/contact">Contact us</Link>
        <Link href="/#top">Back to top ↑</Link>
      </div>

      <div>
        <strong>COME SAY HELLO</strong>
        <a href="mailto:officialpokhars@gmail.com">
          officialpokhars@gmail.com
        </a>
        <span>Made with roots &amp; heart<br />in Bihar, India</span>
      </div>
    </div>
  </div>

  <div className="footer-bottom">
    <span>© {new Date().getFullYear()} POKHAR’S. ALL RIGHTS RESERVED.</span>
    <span>GOOD MOOD. GREAT CRUNCH. · BIHAR, INDIA</span>
  </div>
</footer>

    </main>
  );
}
