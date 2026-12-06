import Link from "next/link";

export default function OurStoryPage() {
  return (
    <main className="our-story-page">
      <header className="our-story-nav">
        <Link href="/" className="our-story-wordmark" aria-label="POKHAR’S home">POKHAR’S<span>✿</span></Link>
        <nav aria-label="Story navigation">
          <Link href="/#flavours">SHOP FLAVOURS</Link>
          <Link href="/#heritage">OUR PEOPLE</Link>
          <Link href="/#combo-builder">BUILD A COMBO</Link>
        </nav>
      </header>

      <section className="our-story-hero">
        <p className="our-story-kicker">A LITTLE CULTURE IN THE CRUNCH</p>
        <h1>From our side of the map <em>to your snack time.</em></h1>
        <p className="our-story-lede">A story rooted in Bihar, inspired by Mithila, and made to bring a little more joy to every crunch.</p>
        <div className="our-story-hero-art">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/pokhars-brand-illustration.svg" alt="Mithila-inspired POKHAR’S illustration celebrating Bihar" />
        </div>
        <span className="our-story-side-note">ROOTED IN BIHAR · MADE WITH HEART</span>
      </section>

      <section className="our-story-origin">
        <div className="our-story-origin-art">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/pokhars-story-emblem.svg" alt="Mithila-inspired portrait illustration" />
        </div>
        <div className="our-story-origin-copy">
          <p className="our-story-kicker">WHERE OUR STORY BEGINS</p>
          <h2>A little place. A lot of <em>heritage.</em></h2>
          <p>Bihar’s makhana is more than a snack ingredient. It carries the rhythm of its ponds, the patience of the people who nurture it, and generations of local knowledge.</p>
          <p>POKHAR’S takes inspiration from this place and its people. We bring that spirit into a fresh, flavourful snacking experience while keeping our roots close to everything we create.</p>
        </div>
      </section>

      <section className="our-story-values">
        <div className="our-story-section-heading">
          <p className="our-story-kicker">THE THINGS WE CARRY WITH US</p>
          <h2>Good roots. <em>Good crunch.</em></h2>
        </div>
        <div className="our-story-value-grid">
          <article><span>01</span><h3>Rooted in Bihar</h3><p>Our inspiration begins in the makhana-growing landscape and the communities that make it special.</p></article>
          <article><span>02</span><h3>Inspired by Mithila</h3><p>Folk-art motifs, expressive colours and stories from home shape the world of POKHAR’S.</p></article>
          <article><span>03</span><h3>Made for snack time</h3><p>We believe a familiar ingredient can make room for new flavours, little discoveries and everyday joy.</p></article>
        </div>
      </section>

      <section className="our-story-people">
        <p className="our-story-kicker">THE PEOPLE BEHIND THE SUPERFOOD</p>
        <h2>Every little crunch has a <em>human story.</em></h2>
        <p>From pond keepers and growers to harvesters and local processors, many skilled hands contribute to the makhana story. We celebrate the people, knowledge and care behind this remarkable ingredient.</p>
        <Link className="our-story-button" href="/#heritage">MEET OUR SUPERHEROES <span>↗</span></Link>
      </section>

      <section className="our-story-end">
        <p className="our-story-kicker">YOUR SNACK BREAK, WITH A LITTLE BIHAR IN IT</p>
        <h2>Stay close to your <em>roots.</em></h2>
        <p>Discover the flavours and find your new favourite crunch.</p>
        <Link className="our-story-button our-story-button-light" href="/#flavours">EXPLORE POKHAR’S FLAVOURS <span>↗</span></Link>
      </section>
      <footer className="our-story-footer">
        <Link href="/">← BACK TO HOME</Link>
        <a href="mailto:officialpokhars@gmail.com">officialpokhars@gmail.com</a>
        <span>© {new Date().getFullYear()} POKHAR’S · BIHAR, INDIA</span>
      </footer>
    </main>
  );
}
