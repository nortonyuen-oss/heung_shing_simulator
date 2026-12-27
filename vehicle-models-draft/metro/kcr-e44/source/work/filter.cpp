#include <cstdio>
#include <cstdlib>
#include <vector>
#include <cstdint>
#include <algorithm>
extern "C" {
void *oidnNewDevice(int);
void oidnCommitDevice(void*);
void *oidnNewFilter(void*, const char*);
void oidnSetSharedFilterImage(void*,const char*,void*,int,size_t,size_t,size_t,size_t,size_t);
void oidnCommitFilter(void*);
void oidnExecuteFilter(void*);
int oidnGetDeviceError(void*,const char**);
}
int main(int argc,char**argv){
size_t w=atoi(argv[1]),h=atoi(argv[2]),n=w*h*3;
std::vector<unsigned char> rgb(n);std::vector<float> a(n),b(n);
if(fread(rgb.data(),1,n,stdin)!=n)return 2;
for(int i=0;i<n;++i)a[i]=rgb[i]/255.f;
auto d=oidnNewDevice(1);oidnCommitDevice(d);auto f=oidnNewFilter(d,"RT");
oidnSetSharedFilterImage(f,"color",a.data(),3,w,h,0,0,0);
oidnSetSharedFilterImage(f,"output",b.data(),3,w,h,0,0,0);
oidnCommitFilter(f);oidnExecuteFilter(f);const char*m=nullptr;
if(oidnGetDeviceError(d,&m)){fprintf(stderr,"%s",m);return 3;}
for(int i=0;i<n;++i)rgb[i]=std::clamp(int(.5+255*b[i]),0,255);
fwrite(rgb.data(),1,n,stdout);
}
