<script lang="ts">
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/noto-sans-thai/wght.css';
import './layout.css';
import '../app.css';
import favicon from '#lib/assets/favicon.svg';
import type { LayoutProps } from './$types';

let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon}>
	<meta name="theme-color" content="#f2f2f0">
</svelte:head>

{@render children()}
