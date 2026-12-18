import { lazy, Suspense, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SmoothScroll } from './components/smooth-scroll';
import { Hero } from './components/index';
import { About } from './components/about';
import type {
  ProfileData,
  ProjectItem,
  EducationItem,
  CertificateItem,
} from './lib/portfolio-store';

const ParticleBackground = lazy(() =>
  import('./components/particles').then((m) => ({ default: m.ParticleBackground }))
);
const EducationCertificates = lazy(() =>
  import('./components/education-certificates').then((m) => ({
    default: m.EducationCertificates,
  }))
);
const SafariDemo = lazy(() =>
  import('./components/recent-project').then((m) => ({ default: m.SafariDemo }))
);
const Projects = lazy(() =>
  import('./components/projects').then((m) => ({ default: m.Projects }))
);
const Contact = lazy(() =>
  import('./components/contact').then((m) => ({ default: m.Contact }))
);
const Footer = lazy(() =>
  import('./components/footer').then((m) => ({ default: m.Footer }))
);

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export interface SsrPortfolioPayload {
  profile: ProfileData;
  projects: ProjectItem[];
  education: EducationItem[];
  certificates: CertificateItem[];
}

declare global {
  interface Window {
    __PORTFOLIO_DATA__?: SsrPortfolioPayload;
  }
}

export function App() {
  const ssrData = typeof window !== 'undefined' ? window.__PORTFOLIO_DATA__ : undefined;
  const visibleProjects = ssrData?.projects?.filter((p) => p.isActive !== false);

  useEffect(() => {
    let morphCtx: gsap.Context | null = null;
    let morphBuilt = false;
    let resizeTimer: number | undefined;
    let lastWidth = window.innerWidth;

    const setupSharedMorph = () => {
      if (
        document.documentElement.dataset.heroHydrated !== 'true' ||
        document.documentElement.dataset.aboutHydrated !== 'true'
      ) {
        return;
      }

      const origin = document.getElementById('hero-shared-origin');
      const targetText = document.getElementById('about-shared-target-text');
      const line = document.getElementById('shared-line');
      const homeEl = document.getElementById('home');
      const aboutEl = document.getElementById('about');
      if (!origin || !targetText || !homeEl || !aboutEl) return;

      if (morphBuilt) return;
      morphBuilt = true;

      const buildMorph = () => {
        morphCtx?.revert();
        gsap.set(origin, { clearProps: 'x,y,scale,opacity' });
        gsap.set(targetText, { opacity: 0 });

        const originRect = origin.getBoundingClientRect();
        const targetRect = targetText.getBoundingClientRect();
        const homeRect = homeEl.getBoundingClientRect();
        const aboutRect = aboutEl.getBoundingClientRect();

        const originCenterYInHome = originRect.top - homeRect.top + originRect.height / 2;
        const targetCenterYInAbout = targetRect.top - aboutRect.top + targetRect.height / 2;

        const scale = originRect.width > 0 ? targetRect.width / originRect.width : 0.25;
        const dx = targetRect.left + targetRect.width / 2 - (originRect.left + originRect.width / 2);
        const dy = homeEl.offsetHeight + targetCenterYInAbout - originCenterYInHome;

        const isTouchOrSmall = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;

        morphCtx = gsap.context(() => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: '#about',
              start: isTouchOrSmall ? 'top 98%' : 'top bottom',
              end: isTouchOrSmall ? 'top 55%' : 'top 45%',
              scrub: isTouchOrSmall ? 0.12 : 0.5,
            },
          });

          tl.fromTo(
            origin,
            { x: 0, y: 0, scale: 1, force3D: true },
            {
              x: dx,
              y: dy,
              scale,
              force3D: true,
              ease: isTouchOrSmall ? 'none' : 'power2.inOut',
              duration: 0.9,
            },
            0
          )
            .fromTo(
              origin,
              { opacity: 0 },
              { opacity: 0.85, ease: 'power1.out', duration: 0.2 },
              0
            )
            .to(origin, { opacity: 0, duration: 0.25, ease: 'power1.in' }, 0.7)
            .to(targetText, { opacity: 1, duration: 0.28, ease: 'power1.out' }, 0.7);

          if (line) {
            gsap.fromTo(
              line,
              { opacity: 0 },
              {
                opacity: 1,
                scrollTrigger: {
                  trigger: '#about',
                  start: isTouchOrSmall ? 'top 72%' : 'top 60%',
                  end: isTouchOrSmall ? 'top 55%' : 'top 45%',
                  scrub: true,
                },
              }
            );
          }
        });
      };

      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        buildMorph();
        document.fonts?.ready?.then(() => {
          ScrollTrigger.refresh();
          buildMorph();
        });
      });
    };

    const handleResize = () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        morphBuilt = false;
        ScrollTrigger.refresh();
        setupSharedMorph();
      }, 200);
    };

    window.addEventListener('portfolio:hero-hydrated', setupSharedMorph);
    window.addEventListener('portfolio:about-hydrated', setupSharedMorph);
    window.addEventListener('resize', handleResize);
    setupSharedMorph();

    return () => {
      window.removeEventListener('portfolio:hero-hydrated', setupSharedMorph);
      window.removeEventListener('portfolio:about-hydrated', setupSharedMorph);
      window.removeEventListener('resize', handleResize);
      window.clearTimeout(resizeTimer);
      morphCtx?.revert();
    };
  }, []);

  return (
    <>
      <SmoothScroll />
      <main>
        <div>
          <Suspense fallback={null}>
            <ParticleBackground />
          </Suspense>
        </div>
        <div>
          <Hero initialProfile={ssrData?.profile} />
        </div>
        <About initialProfile={ssrData?.profile} />
        <div>
          <Suspense fallback={null}>
            <EducationCertificates
              initialEducation={ssrData?.education}
              initialCertificates={ssrData?.certificates}
            />
            <SafariDemo initialProjects={visibleProjects} />
            <Projects initialProjects={visibleProjects} />
            <Contact initialProfile={ssrData?.profile} />
            <Footer />
          </Suspense>
        </div>
      </main>
    </>
  );
}

