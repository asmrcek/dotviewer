###################################
# TODO do the git clone with standard LAStools distribution
###################################

cd C:\Job\pointcloud\c_workspace\dot_converter\
mkdir lastools
cd lastools

git clone https://github.com/m-schuetz/LAStools.git master
cd master
mkdir build
cd build
cmake -G "Visual Studio 14 2015 Win64" ../