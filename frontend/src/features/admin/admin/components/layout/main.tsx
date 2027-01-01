import { cn } from '@admin/lib/utils'
import { AdminBreadcrumbs } from '@admin/layouts/AdminBreadcrumbs'

type MainProps = React.HTMLAttributes<HTMLElement> & {
  fixed?: boolean
  fluid?: boolean
  ref?: React.Ref<HTMLElement>
  hideBreadcrumbs?: boolean
}

export function Main({ fixed, className, fluid, hideBreadcrumbs, children, ...props }: MainProps) {
  return (
    <main
      data-layout={fixed ? 'fixed' : 'auto'}
      className={cn(
        'min-w-0 px-4 py-6 sm:px-6',

        // If layout is fixed, make the main container flex and grow
        fixed && 'flex grow flex-col overflow-hidden',

        // If layout is not fluid, set the max-width
        !fluid &&
          '@7xl/content:mx-auto @7xl/content:w-full @7xl/content:max-w-7xl',
        className
      )}
      {...props}
    >
      {!hideBreadcrumbs && <AdminBreadcrumbs />}
      {children}
    </main>
  )
}
