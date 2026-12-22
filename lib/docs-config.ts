import type { DocsLayoutProps } from 'fumadocs-ui/layouts/docs';
import { iconFromName } from './icons';

export const sidebarTabs: DocsLayoutProps['sidebar'] = {
  tabs: [
    { 
      title: 'Platform', 
      url: '/', 
      description: 'Buildstash platform',
      icon: iconFromName('BookOpen'),
    },
    { 
      title: 'Integrations',
      url: '/integrations', 
      description: 'Connect external tools',
      icon: iconFromName('Plug'),
    },
    { 
      title: 'API', 
      url: '/api', 
      description: 'API reference',
      icon: iconFromName('Code'),
    },
  ],
};