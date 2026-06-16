# Dark Theme

## Overview

The GitHub Panel supports light and dark themes. The theme preference is persisted in `localStorage` and respects the system color scheme preference on first visit.

## How It Works

### Tailwind CSS Dark Variant

The app uses Tailwind CSS's `dark:` variant throughout all components. For example:

```html
<aside class="bg-white dark:bg-gray-900">
```

When the `dark` class is present on the `<html>` element, the `dark:` variants activate.

### Theme Initialization (Flash Prevention)

To prevent a flash of the wrong theme on page load, an inline script runs in the `<head>` of the root layout (`src/app/layout.tsx`):

```javascript
try {
  if (
    localStorage.getItem('theme') === 'dark' ||
    (!localStorage.getItem('theme') &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  ) {
    document.documentElement.classList.add('dark');
  }
} catch(e) {}
```

This runs before React hydrates, so the correct theme is applied immediately without a visible flash.

### System Preference Detection

On first visit (no `theme` key in `localStorage`), the app checks `window.matchMedia('(prefers-color-scheme: dark)')`. If the user's OS or browser is set to dark mode, the dark theme is applied automatically.

### localStorage Persistence

When the user toggles the theme, the preference is saved to `localStorage` under the key `theme` with value `"light"` or `"dark"`. On subsequent visits, this stored preference takes priority over the system preference.

## ThemeToggle Component

The `ThemeToggle` component (`src/components/ThemeToggle.tsx`) provides the toggle button:

- Located in the sidebar footer, above the "Sign Out" button
- Shows a **Moon** icon and label "Dark Mode" when in light mode
- Shows a **Sun** icon and label "Light Mode" when in dark mode
- On click, toggles the `dark` class on `document.documentElement` and saves to `localStorage`

### Component State

- On mount, reads the current theme from `document.documentElement.classList.contains("dark")`
- Uses local React state to track the current theme for icon/label rendering
- Does not use React context -- the theme is managed via DOM class manipulation

## Toggle Location

The theme toggle is located in the `Sidebar` component (`src/components/Sidebar.tsx`), in the bottom section below the navigation links:

```
+---------------------+
|  GitHub Panel        |  <- Header
+---------------------+
|  Dashboard           |
|  Members             |
|  Teams               |
|  Repos               |  <- Navigation
|  Invitations         |
|  Approvals      [3]  |  <- Pending count badge
|  Audit Log           |
|  Settings            |
+---------------------+
|  [role badge]        |  <- Role indicator (owner/admin/viewer)
|  Moon Dark Mode      |  <- Theme toggle
|  -> Sign Out         |  <- Sign out button
+---------------------+
```

## Color Scheme

The app uses a gray-based color palette:

| Element | Light | Dark |
|---------|-------|------|
| Page background | `bg-gray-50` | `bg-gray-950` |
| Text | `text-gray-900` | `text-gray-100` |
| Sidebar background | `bg-white` | `bg-gray-900` |
| Borders | `border-gray-200` | `border-gray-700` |
| Muted text | `text-gray-600` | `text-gray-400` |
| Card/panel background | `bg-white` | `bg-gray-900` |
| Table header | `bg-gray-50` | `bg-gray-800` |
| Active nav item | `bg-gray-100` | `bg-gray-800` |
| Hover states | `hover:bg-gray-50` | `hover:bg-gray-800` |
