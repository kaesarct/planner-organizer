import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { loadFirebaseOptions, provideFirebase } from './app/core/firebase';

loadFirebaseOptions()
  .then((options) =>
    bootstrapApplication(App, {
      ...appConfig,
      providers: [...appConfig.providers, provideFirebase(options)],
    }),
  )
  .catch((err) => console.error(err));
