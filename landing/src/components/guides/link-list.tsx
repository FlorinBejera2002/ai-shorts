import { Icon } from '@/components/ui/icons'
import styles from './guides.module.css'

type LinkListProps = {
  id: string
  title: string
  /** Keep the title for screen readers only, when the page heading already says it. */
  hideTitle?: boolean
  links: { href: string; label: string }[]
}

/** Titled group of internal links, shared by the guides and the product pages. */
export function LinkList({ id, title, hideTitle, links }: LinkListProps) {
  if (links.length === 0) return null
  return (
    <nav aria-labelledby={id} className={styles.linkList}>
      <div className="container">
        <h2 id={id} className={hideTitle ? 'visually-hidden' : `heading ${styles.sectionTitle}`}>
          {title}
        </h2>
        <ul className={styles.links}>
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} className={`card ${styles.link}`}>
                {link.label}
                <Icon name="chevronRight" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
