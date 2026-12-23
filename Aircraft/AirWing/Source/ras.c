// rasterise triangles in UV space: position and triangle index of every texel
#include <math.h>
void ras(int n,const float*uv,const float*p,int S,float*P,int*I){for(int t=0;t<n;t++){const float*u=uv+6*t,*q=p+9*t;float x[3],y[3];for(int i=0;i<3;i++){x[i]=u[2*i]*S-.5f;y[i]=(1-u[2*i+1])*S-.5f;}
 float d=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);if(fabsf(d)<1e-9f)continue;float a=fminf(fminf(x[0],x[1]),x[2]),b=fmaxf(fmaxf(x[0],x[1]),x[2]),c=fminf(fminf(y[0],y[1]),y[2]),e=fmaxf(fmaxf(y[0],y[1]),y[2]);
 for(int j=(int)floorf(c-1);j<=ceilf(e+1);j++)for(int i=(int)floorf(a-1);i<=ceilf(b+1);i++){if(i<0||j<0||i>=S||j>=S)continue;float w1=((i-x[0])*(y[2]-y[0])-(x[2]-x[0])*(j-y[0]))/d,w2=((x[1]-x[0])*(j-y[0])-(i-x[0])*(y[1]-y[0]))/d,w0=1-w1-w2;float m=.0f+1.2f*fmaxf(b-a,e-c)/fabsf(d);if(w0<-m||w1<-m||w2<-m)continue;int in=w0>=0&&w1>=0&&w2>=0;int k=j*S+i;if(I[k]>=0&&!in)continue;I[k]=t;for(int z=0;z<3;z++)P[3*k+z]=w0*q[z]+w1*q[3+z]+w2*q[6+z];}}}
