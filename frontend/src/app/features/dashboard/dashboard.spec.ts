import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { Api } from '@shared/services/api/api';
import { Dashboard, DashboardResponse } from './dashboard';

describe('Dashboard', () => {
  let component: Dashboard;
  let endpoint: string | undefined;

  beforeEach(async () => {
    const response: DashboardResponse = {
      syllabus: {
        '1': {
          title: 'Mathématiques',
          chapters: [{
            title: 'Les suites',
            stats: {
              lesson: { completed: { total: 2 } },
              quiz: { completed: { total: 1 } },
              exercise: { completed: { total: 0 } },
              total: 4,
            },
          }],
        },
      },
      timeline: {
        '2026-12-04': { attempts: 3, new_in_progress: 1, new_completed: 2 },
        '2026-12-02': { attempts: 1, new_in_progress: 0, new_completed: 0 },
      },
    };
    const dashboardResource = {
      value: signal<DashboardResponse | undefined>(response),
      error: signal<unknown>(undefined),
      isLoading: signal(false),
    };

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [{
        provide: Api,
        useValue: {
          get: (url: () => string | undefined) => {
            endpoint = url();
            return dashboardResource;
          },
        },
      }],
    })
    .compileComponents();

    const fixture: ComponentFixture<Dashboard> = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads the current-user dashboard endpoint and maps its stats to charts', () => {
    expect(endpoint).toBe('/api/progress/dashboard/');
    expect(component.progressChartData().labels).toEqual(['Mathématiques · Les suites']);
    expect(component.progressChartData().datasets[0].data).toEqual([75]);
    expect(component.activityChartData().labels).toEqual(['02/12', '04/12']);
    expect(component.activityChartData().datasets.map(dataset => dataset.data)).toEqual([
      [1, 3],
      [0, 1],
      [0, 2],
    ]);
  });
});
