export interface StudioProject {
	title: string;
	category: string;
	color: string;
	description: string;
	href?: string;
}

export const studioProjects: StudioProject[] = [
	{
		title: 'PROJET 01',
		category: 'Identité visuelle',
		color: '#ff493b',
		description: 'Description de ton projet 01.',
	},
	{
		title: 'PROJET 02',
		category: 'Site web',
		color: '#36a8ff',
		description: 'Description de ton projet 02.',
	},
	{
		title: 'PROJET 03',
		category: 'Motion design',
		color: '#ff4fa3',
		description: 'Description de ton projet 03.',
	},
	{
		title: 'PROJET 04',
		category: '3D · Blender',
		color: '#ffb000',
		description: 'Description de ton projet 04.',
	},
	{
		title: 'PROJET 05',
		category: 'Direction artistique',
		color: '#9a7bff',
		description: 'Description de ton projet 05.',
	},
	{
		title: 'PROJET 06',
		category: 'Installation',
		color: '#39ff88',
		description: 'Description de ton projet 06.',
	},
	{
		title: 'PROJET 07',
		category: 'Édition',
		color: '#ff7a2f',
		description: 'Description de ton projet 07.',
	},
	{
		title: 'À PROPOS',
		category: 'Owen Trelat · designer',
		color: '#2fffd0',
		description: 'Designer & développeur créatif.',
	},
	{
		title: 'CONTACT',
		category: 'owen@tonsite.com',
		color: '#e8e8e8',
		description: 'Ouvert aux missions — écris-moi.',
		href: 'mailto:owen@tonsite.com',
	},
];
